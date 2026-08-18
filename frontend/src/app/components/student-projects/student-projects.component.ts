// ✅ ALL IMPORTS (ONLY ONCE)
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ProjectService } from '../../services/project.service';
import { NotificationsService } from '../../services/notifications.service';
import { ProgressBarComponent } from '../progress-bar/progress-bar.component';
import { ChatNotificationBadgeComponent } from '../chat/chat-notification-badge.component';

@Component({
  selector: 'app-student-projects',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, ProgressBarComponent, ChatNotificationBadgeComponent],
  templateUrl: './student-projects.component.html',
  styleUrls: ['./student-projects.component.css']
})
export class StudentProjectsComponent implements OnInit {

  isMentor = false;
  projectTitle = '';
  aboutProject = '';
  guidanceNeeded = '';
  projectId: string | null = null;
  successMessage = '';
  errorMessage = '';
  projectKeywords = '';
  suggestedMentors: any[] = [];
  status = '';

  showRequestModal = false;
  selectedMentor: any = null;
  requestData = { title: '', idea: '', guidanceNeeded: '' };
  isSending = false;

  constructor(
    private router: Router,
    private projectService: ProjectService,
    private route: ActivatedRoute
  ) {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    this.isMentor = user.role === 'mentor';
  }

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      const id = params['id'];
      if (id) {
        this.projectId = id;
        this.fetchProject(id);
      }
    });
  }

  // ================= PROJECT METHODS =================

  onSave() {
    const data = {
      title: this.projectTitle.trim(),
      idea: this.aboutProject,
      guidanceNeeded: this.guidanceNeeded,
      keywords: this.projectKeywords.split(',').map(k => k.trim()).filter(k => k)
    };

    if (!data.title || !data.idea) {
      this.errorMessage = 'Title and Idea required';
      return;
    }

    this.projectService.createProject(data).subscribe({
      next: (res: any) => {
        this.projectId = res._id;
        this.successMessage = 'Project saved!';
        this.router.navigate([], {
          relativeTo: this.route,
          queryParams: { id: res._id },
          queryParamsHandling: 'merge'
        });
        this.fetchSuggestions();
      },
      error: (err: any) => {
        this.errorMessage = err?.error?.message || 'Error saving project';
      }
    });
  }

  onUpdate() {
    if (!this.projectId) return;

    const data = {
      title: this.projectTitle.trim(),
      idea: this.aboutProject,
      guidanceNeeded: this.guidanceNeeded,
      keywords: this.projectKeywords.split(',').map(k => k.trim()).filter(k => k)
    };

    this.projectService.updateProject(this.projectId, data).subscribe({
      next: () => this.successMessage = 'Project updated!',
      error: (err: any) =>
        this.errorMessage = err?.error?.message || 'Error updating'
    });
  }

  onKeywordsChange() {
    const combinedInput = `${this.projectTitle} ${this.aboutProject} ${this.projectKeywords}`.trim();
    if (!combinedInput) {
      this.suggestedMentors = [];
      return;
    }

    const keywords = combinedInput.split(/[\s,]+/).filter(k => k.trim());

    this.projectService.getSuggestionsByKeywords(keywords).subscribe({
      next: (mentors: any[]) => this.suggestedMentors = mentors
    });
  }

  fetchSuggestions() {
    if (!this.projectId) return;
    this.projectService.getSuggestedMentors(this.projectId)
      .subscribe((m: any) => this.suggestedMentors = m);
  }

  connectToMentor(mentor: any) {
    this.selectedMentor = mentor;
    this.requestData = {
      title: this.projectTitle,
      idea: this.aboutProject,
      guidanceNeeded: this.guidanceNeeded
    };
    this.showRequestModal = true;
  }

  closeRequestModal() {
    this.showRequestModal = false;
  }

  sendRequest() {
    if (!this.projectId || !this.selectedMentor) return;

    this.isSending = true;
    this.projectService.updateProject(this.projectId, {
      mentorId: this.selectedMentor._id,
      title: this.requestData.title,
      idea: this.requestData.idea,
      guidanceNeeded: this.requestData.guidanceNeeded
    }).subscribe({
      next: () => {
        this.successMessage = 'Request sent!';
        this.showRequestModal = false;
        this.isSending = false;
        // Optionally redirect to dashboard or details
      },
      error: () => this.isSending = false
    });
  }

  // ================= FETCH PROJECT =================

  fetchProject(id: string) {
    this.projectService.getStudentProjects().subscribe((projects: any[]) => {
      const p = projects.find(x => x._id === id);
      if (p) {
        this.projectTitle = p.title;
        this.aboutProject = p.idea;
        this.guidanceNeeded = p.guidanceNeeded;
        this.projectKeywords = p.keywords?.join(', ') || '';
        this.status = p.status;
        this.fetchSuggestions();
      }
    });
  }
}
