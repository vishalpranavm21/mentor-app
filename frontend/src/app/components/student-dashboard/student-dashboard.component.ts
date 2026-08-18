import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { ProjectService } from '../../services/project.service';
import { AuthService } from '../../services/auth.service';
import { ProgressBarComponent } from '../progress-bar/progress-bar.component';
import { ChatNotificationBadgeComponent } from '../chat/chat-notification-badge.component';
import { NotificationsService } from '../../services/notifications.service';
import { Subscription } from 'rxjs';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-student-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, ProgressBarComponent, ChatNotificationBadgeComponent, FormsModule],
  templateUrl: './student-dashboard.component.html',
  styleUrls: ['./student-dashboard.component.css']
})
export class StudentDashboardComponent implements OnInit, OnDestroy {

  project: any = null;
  projects: any[] = [];
  activeProjects: any[] = [];
  completedMilestones: number = 0;
  totalMilestones: number = 0;
  userName: string = 'Student';
  userUsn: string = '';
  suggestedMentors: any[] = [];
  notifications: any[] = [];
  errorMessage: string = '';

  selectedMentor: any = null;

  showSelfProfileModal: boolean = false;
  userId: string = '';
  studentDetails = {
    name: '',
    email: '',
    usn: '',
    domain: '',
    specialization: '',
    year: ''
  };

  private userSubscription!: Subscription;

  constructor(
    private projectService: ProjectService,
    private authService: AuthService,
    private notificationsService: NotificationsService,
    private router: Router
  ) { }

  ngOnInit() {
    this.userSubscription = this.authService.currentUser.subscribe(user => {

      if (!user) {
        this.router.navigate(['/login/student']);
        return;
      }

      // Role protection
      if (user.role === 'mentor') {
        this.router.navigate(['/mentor/dashboard']);
        return;
      }

      if (user.role === 'student') {
        this.userId = user._id || user.id;
        this.userName = user.name ? user.name : 'Student';
        this.userUsn = user.usn || '';
        this.fetchDashboardData();

        // Populate form data
        this.studentDetails.name = user.name || '';
        this.studentDetails.email = user.email || '';
        this.studentDetails.usn = user.usn || '';
        this.studentDetails.domain = user.domain || '';
        this.studentDetails.specialization = user.specialization || '';
        this.studentDetails.year = user.year || '';

        this.fetchFreshProfile();
      }

    });

    this.notificationsService.getNotifications().subscribe(notifs => {
      this.notifications = notifs;
    });
  }

  fetchFreshProfile() {
    if (!this.userId) return;
    this.authService.getUserProfile(this.userId).subscribe({
      next: (user: any) => {
        if (user && user._id) {
          this.studentDetails.name = user.name || '';
          this.studentDetails.email = user.email || '';
          this.studentDetails.usn = user.usn || '';
          this.studentDetails.domain = user.domain || '';
          this.studentDetails.specialization = user.specialization || '';
          this.studentDetails.year = user.year || '';
        }
      }
    });
  }

  ngOnDestroy() {
    if (this.userSubscription) {
      this.userSubscription.unsubscribe();
    }
  }

  fetchDashboardData() {
    this.projectService.getStudentProjects().subscribe({
      next: (projects) => {
        if (projects && projects.length > 0) {
          this.projects = projects;
          this.activeProjects = projects.filter((p: any) => p.status !== 'rejected' && p.status !== 'draft' && p.status !== 'dropped_by_mentor' && p.status !== 'dropped_by_student');

          this.project = this.activeProjects.length > 0 ? this.activeProjects[0] : projects[0];

          this.totalMilestones = this.activeProjects.reduce((acc, p) => acc + (p.milestones?.length || 0), 0);
          this.completedMilestones = this.activeProjects.reduce((acc, p) => acc + (p.milestones?.filter((m: any) => m.status === 'completed').length || 0), 0);

          if (this.project && this.project._id) {
            this.fetchSuggestions(this.project._id);
          }
        }
      },
      error: (err) => console.error('Error fetching projects:', err)
    });
  }

  fetchSuggestions(projectId: string) {
    this.projectService.getSuggestedMentors(projectId).subscribe({
      next: (mentors) => this.suggestedMentors = mentors,
      error: (err) => console.error('Error fetching suggestions:', err)
    });
  }

  openMentorModal(mentor: any) {
    // Show basic info first for immediate UI feedback
    this.selectedMentor = mentor;

    // Then quietly fetch full info from API if we have an ID
    const mentorId = mentor.id || mentor._id;
    if (mentorId) {
      this.authService.getUserProfile(mentorId).subscribe({
        next: (res: any) => {
          if (res && res._id) {
            this.selectedMentor = res;
          }
        },
        error: (err) => console.error('Failed to fetch full mentor details:', err)
      });
    }
  }

  markNotificationAsRead(id: string) {
    this.notificationsService.markAsRead(id);
  }

  clearAllNotifications() {
    this.notificationsService.clearAll();
  }

  openSelfProfile() {
    this.showSelfProfileModal = true;
  }

  saveSelfProfile() {
    this.showSelfProfileModal = false;

    // Immediately update local storage so user sees the change next time
    const userStr = localStorage.getItem('user');
    if (userStr) {
      const userObj = JSON.parse(userStr);
      Object.assign(userObj, this.studentDetails);
      localStorage.setItem('user', JSON.stringify(userObj));
    }

    if (this.userId) {
      this.authService.updateStudentProfile(this.userId, this.studentDetails).subscribe({
        next: (res) => {
          this.userName = this.studentDetails.name ? this.studentDetails.name.split(' ')[0] : 'Student';
          this.userUsn = this.studentDetails.usn || '';
          console.log('Profile saved remotely');
        },
        error: (err) => console.error('Error saving profile remotely:', err)
      });
    }
  }
}