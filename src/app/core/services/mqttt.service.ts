import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import mqtt from 'mqtt';
import { Rest } from './rest';
import { State } from './state';
import { ToastService } from './toast.service';

@Injectable({
    providedIn: 'root'
})
export class Mqtt {

    topic = "sl";
    maintopic = "vidani"
    // private url = "ws://fountain.shreeiot.com/mqtt";




    private protocal = document.location.protocol == 'https:' ? 'wss' : 'ws';
    private url = this.protocal + `://` + document.location.hostname + `/mqtt`;
    private socket: mqtt.MqttClient | null = null;
    connected = false;
    connectedList: { [k: string]: any } = {};


    constructor(
        private _rest: Rest,
        private _state: State,
        private _router: Router,
        private toast: ToastService

    ) {

        try {
            this.socket = mqtt.connect(this.url, {
                username: 'vijay',
                password: 'pratap',
            });

            this.socket.on('connect', async () => {
                if (this.connected) return;
                this.connected = true;

                const devices = this._state.devices_list || [];
                let index = 0;

                if (devices.length > 0) {
                    this.createNotification();
                    devices.forEach((dev: any) => {
                        if (dev?.id) {
                            this.get_data(dev.id);
                        }
                    });
                }
            });

            this.socket.on('error', (err: any) => {
                console.error('MQTT Error:', err);
            });

            this.socket.on('close', () => {
                this.connected = false;
            });
        } catch (e) {
            console.error('Failed to init MQTT:', e);
        }


    }

    createNotification(): void {
        this.toast.success('Connected');
    }


    async start_connction() {
        if (this.socket) {
            this.socket.removeAllListeners('message');
        }
        Object.keys(this._state.devices || {}).forEach((key) => {
            this.remove_conn(this._state.devices[key]);
        });

        this._rest.getDevices().subscribe(
            (data: any) => {
                this._state.devices_list = [];
                if (data && data.data && data.data.length) {
                    const list = data.data;
                    Object.keys(list).forEach((key) => {
                        this._state.devices_list.push(list[key]);
                        this.add_conn(list[key]);
                    });
                }

            },
            (err: any) => {
                if (err && err.status === 401) {
                    localStorage.removeItem('id');
                    localStorage.removeItem('token');
                    this._state.token = null;
                    this._state.devices_list = [];
                    this._state.devices = {} as any;
                    this._router.navigate(['/login']);
                } else {
                    console.error('Failed to get devices', err);
                }
            }
        );
    }


    get allDevices() {
        const devices = this._state.devices_list || [];
        return devices.sort((a: any, b: any) => {
            const aOnline = a.connected === 1;
            const bOnline = b.connected === 1;

            if (aOnline && !bOnline) return -1;
            if (!aOnline && bOnline) return 1;
            return 0;

        });
    }

    get onlineDevices() {
        return this._state.devices_list.filter((dev: any) => this._state.devices[dev.id]?.connected === 1);
    }

    get offlineDevices() {
        return this._state.devices_list.filter((dev: any) => this._state.devices[dev.id]?.connected !== 1);
    }

    get faultedDevices() {
        return this._state.devices_list.filter((dev: any) => {
            const deviceState = this._state.devices[dev.id];
            return deviceState && deviceState.flt && deviceState.flt.length > 0;
        }
        );
    }

    add_conn(device: any) {
        if (!device) return;
        const id = device.id;
        const uuid = device.uuid;

        if (!this.socket) {
            return;
        }

        this.socket.subscribe(`${this.maintopic}/${this.topic}/${uuid}/data`, (err) => {
            if (err) {
                console.error('subscribe data err', err);
            }
        });

        this.socket.subscribe(`${this.maintopic}/${this.topic}/${uuid}/notify`, (err) => {
            if (err) {
                console.error('subscribe notify err', err);
            }
        });

        this.socket.subscribe(`${this.maintopic}/${this.topic}/${uuid}/config`, (err) => {
            if (err) {
                console.error('subscribe config err', err);
            }
        });

        this._state.devices[id] = device;
        this._state.devices[id].connected = 0;
        this._state.devices[id].flt = '';
        this._state.devices[id].v1 = undefined;
        this._state.devices[id].v2 = 0;
        this._state.devices[id].v3 = 0;
        this._state.devices[id].c1 = 0;
        this._state.devices[id].c2 = 0;
        this._state.devices[id].c3 = 0;
        this._state.devices[id].s1 = undefined;
        this._state.devices[id].s2 = undefined;
        this._state.devices[id].s3 = undefined;
        this._state.devices[id].vf1 = 0;
        this._state.devices[id].vf2 = 0;
        this._state.devices[id].vf3 = 0;
        this._state.devices[id].cf1 = 0;
        this._state.devices[id].cf2 = 0;
        this._state.devices[id].cf3 = 0;

        this.socket.on('message', (topic: string, payload: Buffer) => {
            try {
                const topicParts = topic.split('/');
                if (topicParts.length < 4) return;
                const topicUuid = topicParts[2];
                const topicName = topicParts[3];

                if (String(topicUuid) !== String(uuid)) return;


                const data = JSON.parse(payload.toString());

                if (topicName === 'data' || topicName === 'notify') {
                    if (this.connectedList[id]) clearTimeout(this.connectedList[id]);
                    this.connectedList[id] = setTimeout(() => {
                        if (this._state.devices[id]) this._state.devices[id].connected = 0;
                    }, 1000 * 60 * 15);

                    if (this._state.devices[id]) {
                        this._state.devices[id].connected = 1;
                        const dev = data.devices && data.devices[0] ? data.devices[0] : null;
                        if (dev) {
                            this._state.devices[id].v1 = dev.ai[0];
                            this._state.devices[id].v2 = dev.ai[1];
                            this._state.devices[id].v3 = dev.ai[2];
                            this._state.devices[id].c1 = dev.ai[3];
                            this._state.devices[id].c2 = dev.ai[4];
                            this._state.devices[id].c3 = dev.ai[5];

                            this._state.devices[id].s1 = dev.do[0];
                            this._state.devices[id].s2 = dev.do[1];
                            this._state.devices[id].s3 = dev.do[2];

                            this._state.devices[id].time = data.time;

                            this._state.devices[id].vf1 = dev.flt[0];
                            this._state.devices[id].vf2 = dev.flt[1];
                            this._state.devices[id].vf3 = dev.flt[2];
                            this._state.devices[id].cf1 = dev.flt[3];
                            this._state.devices[id].cf2 = dev.flt[4];
                            this._state.devices[id].cf3 = dev.flt[5];


                            //console.log('time', this._state.devices[id].time);

                            // console.log('tanklevel', this._state.devices[id].tanklevel);


                            let msg = '';
                            const flt = dev.flt || [];
                            if (flt[0] === 1) msg += "There is under voltage fault in phase 'R'. ";
                            if (flt[0] === 2) msg += "There is over voltage fault in phase 'R'. ";
                            if (flt[1] === 1) msg += "There is under voltage fault in phase 'Y'. ";
                            if (flt[1] === 2) msg += "There is over voltage fault in phase 'Y'. ";
                            if (flt[2] === 1) msg += "There is under voltage fault in phase 'B'. ";
                            if (flt[2] === 2) msg += "There is over voltage fault in phase 'B'. ";

                            if (flt[3] === 1 && dev.do[0] === 1) msg += "There is under current fault in phase 'R'. ";
                            if (flt[3] === 2 && dev.do[0] === 1) msg += "There is over current fault in phase 'R'. ";
                            if (flt[4] === 1 && dev.do[0] === 1) msg += "There is under current fault in phase 'Y'. ";
                            if (flt[4] === 2 && dev.do[0] === 1) msg += "There is over current fault in phase 'Y'. ";
                            if (flt[5] === 1 && dev.do[0] === 1) msg += "There is under current fault in phase 'B'. ";
                            if (flt[5] === 2 && dev.do[0] === 1) msg += "There is over current fault in phase 'B'. ";

                            if (flt[6] === 2) msg += "There is imbalance voltage fault between phase 'R - Y'. ";
                            if (flt[7] === 2) msg += "There is imbalance voltage fault between phase 'Y - B'. ";
                            if (flt[8] === 2 && dev.do[0] === 1) msg += "There is imbalance current fault between phase 'B - R'. ";
                            if (flt[9] === 2 && dev.do[0] === 1) msg += "There is imbalance current fault between phase 'R - Y'. ";
                            if (flt[10] === 2 && dev.do[0] === 1) msg += "There is imbalance current fault between phase 'Y - B'. ";
                            if (flt[11] === 2 && dev.do[0] === 1) msg += "There is imbalance current fault between phase 'B - R'. ";
                            if (flt[12] === 1) msg += "There is technical fault in phase 'R'. ";
                            if (flt[13] === 1 && dev.do[0] === 1) msg += "There is technical fault in phase 'Y'. ";
                            if (flt[14] === 1 && dev.do[0] === 1) msg += "There is technical fault in phase 'B'. ";
                            if (flt[19] === 1) msg += "There is Phase reverse fault.";

                            if (msg) this._state.devices[id].flt = msg; else this._state.devices[id].flt = '';


                            if (topicName === 'notify') {
                                console.log(this._state.devices[id]);
                            }
                        }
                        //  console.log(data);
                    }
                } else if (topicName === 'config') {
                    if (data.type === 'time') {
                        this._state.schedule[id] = [];
                        const time_list = data.value || [];
                        time_list.forEach((time_string: string) => {
                            const parts = time_string.split(',');
                            const status = parts[0] === '1';
                            const fromMinutes = Number(parts[1]) || 0;
                            const toMinutes = Number(parts[2]) || 0;
                            const from = (('0' + Math.floor(fromMinutes / 60)).slice(-2)) + ':' + (('0' + (fromMinutes % 60)).slice(-2));
                            const to = (('0' + Math.floor(toMinutes / 60)).slice(-2)) + ':' + (('0' + (toMinutes % 60)).slice(-2));
                            this._state.schedule[id].push([status, from, to]);
                        });
                    } else if (data.type === 'config') {
                        this._state.device_config[id] = [];
                        Object.keys(data).forEach((key) => {
                            this._state.device_config[id].push({ key, value: (data as any)[key] });

                            if (key === 'analog_limit') {
                                this._state.device_analog_limit[id] = [];
                                (data as any)[key].forEach((element: string) => {
                                    this._state.device_analog_limit[id].push(element.split(','));
                                });
                            }
                        });
                    }
                }
            } catch (e) {
                console.error('Error parsing MQTT message for topic', topic, e);
                try {
                    const tname = topic.split('/')[3] || 'unknown';
                    const tuuid = topic.split('/')[2] || 'unknown';
                } catch (ee) { }
            }
        });
    }


    remove_conn(device: any) {
        if (!device || !this.socket) return;
        const id = device.id;
        const uuid = device.uuid;

        try {
            this.socket.unsubscribe(`${this.maintopic}/${this.topic}/${uuid}/data`);
            this.socket.unsubscribe(`${this.maintopic}/${this.topic}/${uuid}/config`);
            this.socket.unsubscribe(`${this.maintopic}/${this.topic}/${uuid}/notify`);
        } catch (e) {
            console.warn('Error while unsubscribing', e);
        }
        delete this._state.devices[id];
    }

    get_data(id: any) {
        const uuid = this._state.devices[id].uuid;
        if (this.socket)
            this.socket.publish(
                `${this.maintopic}/${this.topic}/${uuid}`,
                JSON.stringify({ type: 'command', id: 1, cmd: 'get_data' })
            );
    }

    async toggle_switch(id: any, switch_id: any, value: any) {
        const uuid = this._state.devices[id]?.uuid;
        if (!uuid) {
            return;
        }

        if (!this.socket) {
            return;
        }

        this.socket!.publish(
            `${this.maintopic}/${this.topic}/${uuid}`,
            JSON.stringify({ type: 'control', id: 1, key: switch_id, value }),
            {},
            (err: any) => {
                if (err) {
                }
            }
        );

        let elapsed = 0;
        const interval = setInterval(() => {
            const dev = this._state.devices[id];
            if (dev && dev[`s${switch_id}`] === value) {
                clearInterval(interval);

            } else if (elapsed >= 30) {
                clearInterval(interval);
            }
            elapsed++;
        }, 1000);
    }

    get_schedule(id: any) {
        const uuid = this._state.devices[id].uuid;
        if (!this.socket) return;
        this.socket.publish(
            `${this.maintopic}/${this.topic}/${uuid}`,
            JSON.stringify({ type: 'command', id: 1, cmd: 'get_time' }),
            {},
            (err) => {
            }
        );
    }

    get_config(id: any) {
        const uuid = this._state.devices[id].uuid;
        if (!this.socket) return;
        this.socket.publish(
            `vidani/${this.topic}/${uuid}`,
            JSON.stringify({ type: 'command', id: 1, cmd: 'get_config' }),
            {},
            (err) => {
            }
        );
    }

    update_schedule(id: any, month: number) {
        const uuid = this._state.devices[id].uuid;
        const timelist = new Array(96).fill('0000');
        let count = 0;
        (this._state.schedule[id] || []).forEach((slot: any) => {
            const start = slot.start || slot[1] || null;
            const end = slot.end || slot[2] || null;
            if (start && end) {
                const startParts = start.split('T')[1].split(':');
                const endParts = end.split('T')[1].split(':');
                const time = Number(startParts[0]) * 60 + Number(startParts[1]);
                const time1 = Number(endParts[0]) * 60 + Number(endParts[1]);
                timelist[count] = ('0000' + time).slice(-4);
                count++;
                timelist[count] = ('0000' + time1).slice(-4);
                count++;
            }
        });

        if (!this.socket) return;
        this.socket.publish(
            `vidani/${this.topic}/${uuid}`,
            JSON.stringify({ type: 'time', id: 1, key: ('0' + month).slice(-2), value: timelist }),
            {},
            (err) => {
            }
        );
    }

    update_config(id: any, key: any, value: any) {
        const uuid = this._state.devices[id].uuid;
        if (!this.socket) return;
        this.socket.publish(
            `vidani/${this.topic}/${uuid}`,
            JSON.stringify({ type: 'config', id: 1, key, value }),
            {},
            (err) => {
            }
        );
    }

    logout() {
        const confirmLogout = window.confirm('Are you sure you want to logout?');

        if (confirmLogout) {
            localStorage.removeItem('id');
            localStorage.removeItem('token');
            Object.keys(this._state.devices || {}).forEach((key) => {
                this.remove_conn(this._state.devices[key]);
            });

            this._state.token = null;
            this._state.devices_list = [];
            this._state.devices = {};
            this._state.clearToken();
            //  location.reload();
            this._router.navigate(['/login']).then(() => {
            });
        }
    }


    tConv24(time24: string) {
        const ts = time24;
        const H = +ts.substr(0, 2);
        let h = H % 12 || 12;
        h = Number(h < 10 ? '0' + h : h);
        const ampm = H < 12 ? 'a' : 'p';
        return ' to ' + h + ts.substr(2, 3) + ampm;
    }

    // private loading: HTMLIonLoadingElement | null = null;




}














