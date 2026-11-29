import { Component, inject } from '@angular/core';
import { DashboardStore } from '../../core/dashboard-store';

@Component({
  standalone: true,
  selector: 'app-new-campaign',
  styleUrl: './new-campaign.scss',
  templateUrl: './new-campaign.html',
})
export class NewCampaign {
  readonly store = inject(DashboardStore);
}
