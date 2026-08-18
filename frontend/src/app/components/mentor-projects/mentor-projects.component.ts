import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { ProjectService } from '../../services/project.service';
import { ChatNotificationBadgeComponent } from '../chat/chat-notification-badge.component';

@Component({
  selector: 'app-mentor-projects',
  standalone: true,
  imports: [CommonModule, RouterLink, ChatNotificationBadgeComponent],
  templateUrl: './mentor-projects.component.html',
  styleUrls: ['./mentor-projects.component.css']
})
export class MentorProjectsComponent implements OnInit {
  projects: any[] = [];
  loading: boolean = true;
  error: string = '';

  constructor(private projectService: ProjectService, private router: Router) { }

  ngOnInit() {
    this.fetchProjects();
  }

  fetchProjects() {
    this.loading = true;
    this.projectService.getMentorAllProjects().subscribe({
      next: (projects) => {
        this.projects = projects;
        this.loading = false;
      },
      error: (err) => {
        this.error = 'Failed to load projects';
        this.loading = false;
        console.error(err);
      }
    });
  }

  viewProject(projectId: string) {
    // If needed to route somewhere specific, though mentor project details modal can be launched
  }

  get completedCount(): number {
    return this.projects.filter(p => p.status === 'completed').length;
  }

  get ongoingCount(): number {
    return this.projects.filter(p => p.status === 'approved' || p.status === 'in_progress').length;
  }

  get droppedCount(): number {
    return this.projects.filter(p => p.status === 'rejected' || p.status === 'dropped_by_mentor' || p.status === 'dropped_by_student').length;
  }
}
