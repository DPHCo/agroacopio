import { Component, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AgroDataService } from './core/agro-data.service';
import { NetworkService } from './core/network.service';

@Component({
  imports: [RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App implements OnInit {
  constructor(
    readonly data: AgroDataService,
    readonly network: NetworkService,
  ) {}

  async ngOnInit(): Promise<void> {
    await this.network.initialize();
  }
}
