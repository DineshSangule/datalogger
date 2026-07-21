import { Component, OnInit, OnDestroy, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { GatewayService } from '../../../core/services/gateway.service';
import { Gateway, GatewayStatus } from '../../../core/models/gateway.model';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-gateway-list',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './gateway-list.component.html',
  styleUrls: ['./gateway-list.component.css']
})
export class GatewayListComponent implements OnInit, OnDestroy {
  gateways = signal<Gateway[]>([]);
  filtered = signal<Gateway[]>([]);
  searchTerm = signal('');
  filterStatus = signal<string>('all');
  private sub!: Subscription;


  modalVisible = signal(false);
  editMode = signal(false);
  editId = signal<string | null>(null);
  gatewayForm!: FormGroup;

  // Custom UI variables for delete confirmation dropdown tracking
  activeDeleteConfirmId = signal<string | null>(null);

  referenceTime = Date.now();

  private gatewayService = inject(GatewayService);
  private fb = inject(FormBuilder);
  private toast = inject(ToastService);
  public router = inject(Router);

  ngOnInit(): void {
    this.initForm();
    this.sub = this.gatewayService.getAll().subscribe(gws => {
      this.referenceTime = Date.now();
      this.gateways.set(gws);
      this.applyFilter();
    });
  }

  initForm(): void {
    this.gatewayForm = this.fb.group({
      name: ['', [Validators.required]],
      area: ['', [Validators.required]],
      location: [''],
      status: ['online' as GatewayStatus],
      wifiStrength: [85],
      totalSensors: [0],
      onlineSensors: [0],
      offlineSensors: [0],
      // Extended fields
      imei: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(32)]],
      lat: [null],
      lng: [null],
      registerDate: [''],
      expiryDate: [''],
      lastData: [''],
    });
  }

  applyFilter(): void {
    let list = [...this.gateways()];
    const search = this.searchTerm().toLowerCase();
    if (search) list = list.filter(g => g.name.toLowerCase().includes(search) || g.area.toLowerCase().includes(search));
    if (this.filterStatus() !== 'all') list = list.filter(g => g.status === this.filterStatus());
    this.filtered.set(list);
  }

  onSearch(val: string): void { this.searchTerm.set(val); this.applyFilter(); }
  onFilter(val: string): void { this.filterStatus.set(val); this.applyFilter(); }

  openAdd(): void {
    this.editMode.set(false); this.editId.set(null);
    this.gatewayForm.reset({
      status: 'online',
      wifiStrength: 85,
      totalSensors: 0,
      onlineSensors: 0,
      offlineSensors: 0,
      imei: '',
      lat: null,
      lng: null,
      registerDate: '',
      expiryDate: '',
      lastData: '',
    });
    this.modalVisible.set(true);
  }

  openEdit(gw: Gateway, event: MouseEvent): void {
    event.stopPropagation();
    this.editMode.set(true); this.editId.set(gw.id);
    this.gatewayForm.patchValue(gw);
    this.modalVisible.set(true);
  }

  saveGateway(): void {
    if (this.gatewayForm.invalid) {
      Object.values(this.gatewayForm.controls).forEach(c => {
        c.markAsDirty();
        c.updateValueAndValidity();
      });
      return;
    }
    const val = this.gatewayForm.value;
    if (this.editMode()) {
      this.gatewayService.update(this.editId()!, val).subscribe({
        next: () => {
          this.toast.success('Gateway updated successfully');
          this.modalVisible.set(false);
        },
        error: (err) => {
          this.toast.error(err.error?.error || 'Failed to update gateway');
        }
      });
    } else {
      this.gatewayService.add(val).subscribe({
        next: () => {
          this.toast.success('Gateway added successfully');
          this.modalVisible.set(false);
        },
        error: (err) => {
          this.toast.error(err.error?.error || 'Failed to add gateway');
        }
      });
    }
  }

  toggleDeleteConfirm(id: string, event: MouseEvent): void {
    event.stopPropagation();
    if (this.activeDeleteConfirmId() === id) {
      this.activeDeleteConfirmId.set(null);
    } else {
      this.activeDeleteConfirmId.set(id);
    }
  }

  deleteGateway(id: string, event: MouseEvent): void {
    event.stopPropagation();
    this.gatewayService.delete(id).subscribe({
      next: () => {
        this.toast.warning('Gateway deleted');
        this.activeDeleteConfirmId.set(null);
      },
      error: (err) => {
        this.toast.error(err.error?.error || 'Failed to delete gateway');
      }
    });
  }

  getWifiColor(pct: number): string {
    if (pct >= 70) return '#10b981';
    if (pct >= 40) return '#f59e0b';
    return '#f43f5e';
  }

  timeSince(d: Date): string {
    const s = Math.floor((this.referenceTime - new Date(d).getTime()) / 1000);
    if (s < 60) return `${s}s ago`;
    if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    return `${Math.floor(s / 3600)}h ago`;
  }

  trackByGw(index: number, item: Gateway): string {
    return item.id;
  }

  ngOnDestroy(): void { this.sub?.unsubscribe(); }
}
