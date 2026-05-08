import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { ProjectService } from '../../services/project.service';
import { AuthService } from '../../services/auth.service';
import { ProgressBarComponent } from '../progress-bar/progress-bar.component';
import { ChatNotificationBadgeComponent } from '../chat/chat-notification-badge.component';

@Component({
    selector: 'app-all-projects',
    standalone: true,
    imports: [CommonModule, RouterLink, ProgressBarComponent, ChatNotificationBadgeComponent],
    templateUrl: './all-projects.component.html',
    styleUrls: ['./all-projects.component.css']
})
export class AllProjectsComponent implements OnInit {
    projects: any[] = [];
    loading: boolean = true;
    error: string = '';
    selectedMentor: any = null;

    constructor(
        private projectService: ProjectService,
        private authService: AuthService,
        private router: Router
    ) { }

    ngOnInit() {
        this.fetchProjects();
    }

    fetchProjects() {
        this.loading = true;
        this.projectService.getStudentProjects().subscribe({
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

    onDelete(projectId: string, event: Event) {
        event.stopPropagation(); // Prevent card click
        if (confirm('Are you sure you want to delete this project? This action cannot be undone.')) {
            this.projectService.deleteProject(projectId).subscribe({
                next: () => {
                    this.projects = this.projects.filter(p => p._id !== projectId);
                },
                error: (err) => {
                    console.error('Delete error details:', err);
                    alert('Delete Failed. Status: ' + err.status + ' ' + err.statusText + '\nBody: ' + JSON.stringify(err.error));
                }
            });
        }
    }

    viewProject(projectId: string) {
        this.router.navigate(['/student/projects/details', projectId]);
    }

    createNew() {
        this.router.navigate(['/student/projects/new']);
    }
    get approvedCount(): number {
        return this.projects.filter(p => ['approved', 'in_progress', 'completed'].includes(p.status)).length;
    }

    get pendingCount(): number {
        return this.projects.filter(p => p.status === 'pending').length;
    }



    openMentorModal(mentor: any) {
        this.selectedMentor = mentor;
        const mentorId = mentor.id || mentor._id;
        if (mentorId) {
            this.authService.getUserProfile(mentorId).subscribe({
                next: (res: any) => {
                    if (res && res._id) {
                        this.selectedMentor = res;
                    }
                }
            });
        }
    }
}
