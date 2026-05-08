import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { MouseTrailComponent } from './components/mouse-trail/mouse-trail.component';
@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, MouseTrailComponent],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent {
  title = 'frontend';
}
