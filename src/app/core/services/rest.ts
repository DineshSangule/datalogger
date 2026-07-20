import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { State } from './state';
import { Observable } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class Rest {

    public apiurl = "http://localhost:3001";

    //public apiurl = "http://airbin.agromationindia.com/api";

    /*
        public apiurl =
            document.location.hostname == "localhost"
                ? "http://localhost:20048" :
                document.location.protocol + `//` + document.location.hostname + `/api`;
                */

    constructor(private _http: HttpClient, private _state: State) {
    }

    public x(data: any) {
        const httpOptions = {
            headers: new HttpHeaders
                ({
                    token: localStorage.getItem("token") || ''
                })
        };
        return this._http.post(this.apiurl, data, httpOptions);
    }

    public login(data: any) {
        return this._http.post(this.apiurl + "/login", data);
    }



    public getDevices() {
        return this._http.get(this.apiurl + "/getfnDevices",
            {
                headers: new HttpHeaders
                    (
                        {
                            Authorization: this._state.token || ''
                        })
            });
    }



    public addDevice(data: any) {
        return this._http.post(this.apiurl + "/addDevice", data,
            {
                headers: new HttpHeaders
                    (
                        {
                            Authorization: this._state.token || ''
                        }
                    )
            });
    }

    public updateDeviceDetails(data: any) {
        return this._http.post(this.apiurl + "/updatefnDeviceDetails", data,
            {
                headers: new HttpHeaders
                    (
                        {
                            Authorization: this._state.token || ''
                        }
                    )
            });
    }

    public getReports(id: string, from: string, to: string) {
        const data = { id, from, to };
        return this._http.post(this.apiurl + "/getfnReports", data,
            {
                headers: new HttpHeaders
                    (
                        {
                            Authorization: this._state.token || ''
                        }
                    )
            });
    }


    public getAirReports(id: string, from: string, to: string) {
        const data = { id, from, to };
        return this._http.post(this.apiurl + "/getAirReports", data,
            {
                headers: new HttpHeaders
                    (
                        {
                            Authorization: this._state.token || ''
                        }
                    )
            });
    }

    public getMonthReports(id: string, from: string, to: string) {
        const data = { id, from, to };
        return this._http.post(this.apiurl + "/getMonthReports", data,
            {
                headers: new HttpHeaders
                    (
                        {
                            Authorization: this._state.token || ''
                        }
                    )
            }
        );
    }

    public updatepass(data: any) {
        return this._http.post(this.apiurl + "/updateuserpassword", data,
            {
                headers: new HttpHeaders
                    (
                        {
                            Authorization: this._state.token || ''
                        }
                    )
            }
        );
    }

    public setupdatePhase2(data: any) {
        return this._http.post(this.apiurl + "/updatePhase2", data,
            {
                headers: new HttpHeaders
                    (
                        {
                            Authorization: this._state.token || ''
                        }
                    )
            }
        );
    }

    public get_cron(data: any) {
        const url = this.apiurl + "/get_cron";
        const httpOptions = {
            headers: new HttpHeaders({ Authorization: this._state.token || '' }),
        };
        return this._http.post(url, data, httpOptions);
    }

    public set_cron(data: any) {
        const url = this.apiurl + "/set_cron";
        const httpOptions = {
            headers: new HttpHeaders({ Authorization: this._state.token || '' }),
        };
        return this._http.post(url, data, httpOptions);
    }


}

