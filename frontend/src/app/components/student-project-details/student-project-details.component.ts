import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ProjectService } from '../../services/project.service';
import { ProgressBarComponent } from '../progress-bar/progress-bar.component';
import { ChatNotificationBadgeComponent } from '../chat/chat-notification-badge.component';

@Component({
  selector: 'app-student-project-details',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, ProgressBarComponent, ChatNotificationBadgeComponent],
  templateUrl: './student-project-details.component.html',
  styleUrls: ['./student-project-details.component.css']
})
export class StudentProjectDetailsComponent implements OnInit {
  projectId: string | null = null;
  projectTitle = '';
  aboutProject = '';
  guidanceNeeded = '';
  projectKeywords = '';
  status = '';
  progress = 0;
  milestones: any[] = [];
  mentor: any = null;

  suggestedMentors: any[] = [];

  successMessage = '';
  errorMessage = '';

  isEditing = false;
  editTitle = '';
  editIdea = '';
  editGuidance = '';
  editKeywords = '';

  showSubmitModal = false;
  selectedMilestone: any = null;
  submissionText = '';
  submissionType: 'text' | 'file' = 'text';
  selectedFile: File | null = null;
  submitting = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private projectService: ProjectService
  ) { }

  ngOnInit(): void {
    this.route.params.subscribe(params => {
      this.projectId = params['id'];
      if (this.projectId) {
        this.fetchProject(this.projectId);
      } else {
        // Fallback to query params if needed
        this.route.queryParams.subscribe(q => {
          if (q['id']) this.fetchProject(q['id']);
        });
      }
    });
  }

  fetchProject(id: string) {
    this.projectService.getStudentProjects().subscribe((projects: any[]) => {
      const p = projects.find(x => x._id === id);
      if (p) {
        this.projectId = p._id;
        this.projectTitle = p.title;
        this.aboutProject = p.idea;
        this.guidanceNeeded = p.guidanceNeeded;
        this.projectKeywords = p.keywords?.join(', ') || '';
        this.status = p.status;
        this.progress = p.progress || 0;
        this.milestones = p.milestones || [];
        this.mentor = p.mentor;

        if (!this.mentor || this.status === 'draft') {
          this.projectService.getSuggestedMentors(p._id).subscribe({
            next: (mentors: any[]) => this.suggestedMentors = mentors
          });
        }
      } else {
        this.errorMessage = 'Project not found';
      }
    });
  }
  get completedCount(): number {
    return this.milestones.filter(m => m.status === 'completed').length;
  }

  toggleEdit() {
    this.isEditing = !this.isEditing;
    if (this.isEditing) {
      this.editTitle = this.projectTitle;
      this.editIdea = this.aboutProject;
      this.editGuidance = this.guidanceNeeded;
      this.editKeywords = this.projectKeywords;
    }
  }

  onUpdate() {
    if (!this.projectId) return;

    const data = {
      title: this.editTitle.trim(),
      idea: this.editIdea,
      guidanceNeeded: this.editGuidance,
      keywords: this.editKeywords.split(',').map(k => k.trim()).filter(k => k)
    };

    this.projectService.updateProject(this.projectId, data).subscribe({
      next: () => {
        this.successMessage = 'Project updated successfully!';
        this.projectTitle = this.editTitle;
        this.aboutProject = this.editIdea;
        this.guidanceNeeded = this.editGuidance;
        this.projectKeywords = this.editKeywords;
        this.isEditing = false;
        setTimeout(() => this.successMessage = '', 3000);
      },
      error: (err: any) =>
        this.errorMessage = err?.error?.message || 'Error updating project'
    });
  }

  openSubmitModal(milestone: any) {
    this.selectedMilestone = milestone;
    this.showSubmitModal = true;
  }

  closeSubmitModal() {
    this.showSubmitModal = false;
    this.submissionText = '';
    this.selectedFile = null;
  }

  onFileSelected(event: any) {
    this.selectedFile = event.target.files[0];
  }

  dropMentorship() {
    if (!this.projectId) return;
    const pid = this.projectId;
    if (confirm('Are you sure you want to drop out of this mentorship?')) {
      this.projectService.dropProjectStudent(pid).subscribe({
        next: (res) => {
          this.fetchProject(pid);
        },
        error: (err) => {
          this.errorMessage = err.error?.message || 'Error dropping mentorship';
          setTimeout(() => this.errorMessage = '', 3000);
        }
      });
    }
  }

  submitMilestone() {
    if (!this.projectId || !this.selectedMilestone) return;

    this.submitting = true;

    if (this.selectedFile) {
      this.projectService.submitMilestoneWithFile(this.projectId, this.selectedMilestone._id, this.selectedFile, this.submissionText).subscribe({
        next: (res: any) => {
          this.successMessage = 'Milestone submitted!';
          this.progress = res.project.progress;
          this.milestones = res.project.milestones;
          this.submitting = false;
          this.closeSubmitModal();
        },
        error: () => this.submitting = false
      });
    } else {
      this.projectService.submitMilestone({
        projectId: this.projectId,
        milestoneId: this.selectedMilestone._id,
        submission: this.submissionText
      }).subscribe({
        next: (res: any) => {
          this.successMessage = 'Milestone submitted!';
          this.progress = res.progress;
          this.milestones = res.milestones;
          this.submitting = false;
          this.closeSubmitModal();
        },
        error: () => this.submitting = false
      });
    }
  }

  cancelSubmissionRequest(milestone: any) {
    if (!this.projectId) return;
    this.projectService.cancelSubmission(this.projectId, milestone._id)
      .subscribe(() => this.fetchProject(this.projectId!));
  }

  sendRequestToMentor(mentorProfile: any) {
    if (!this.projectId) return;

    const data = {
      title: this.projectTitle,
      idea: this.aboutProject,
      guidanceNeeded: this.guidanceNeeded,
      keywords: this.projectKeywords ? this.projectKeywords.split(',').map(k => k.trim()) : [],
      mentorId: mentorProfile._id || mentorProfile.id
    };

    this.projectService.createProject(data).subscribe({
      next: (res: any) => {
        this.successMessage = `Mentorship request sent to ${mentorProfile.name}!`;
        this.fetchProject(this.projectId!);
        setTimeout(() => this.successMessage = '', 3000);
      },
      error: (err: any) => {
        this.errorMessage = err.error?.message || 'Error sending request';
        setTimeout(() => this.errorMessage = '', 3000);
      }
    });
  }
}
