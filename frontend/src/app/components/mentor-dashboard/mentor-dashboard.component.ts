import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { FormsModule } from '@angular/forms';

import { ProjectService } from '../../services/project.service';
import { AuthService } from '../../services/auth.service';
import { NotificationsService, NotificationItem } from '../../services/notifications.service';
import { ChatNotificationBadgeComponent } from '../chat/chat-notification-badge.component';

@Component({
  selector: 'app-mentor-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, ChatNotificationBadgeComponent, FormsModule],
  templateUrl: './mentor-dashboard.component.html',
  styleUrls: ['./mentor-dashboard.component.css']
})
export class MentorDashboardComponent implements OnInit, OnDestroy {

  menteeCount: number = 0;
  pendingRequests: number = 0;
  userName: string = 'Mentor';
  requests: any[] = [];
  notifications: NotificationItem[] = [];
  mentees: any[] = [];
  maxStudents: number = 5;
  errorMessage: string = '';
  completedProjects: number = 0;
  droppedProjects: number = 0;
  rejectedProjects: number = 0;

  selectedStudent: any = null;

  showProfileModal = false;
  mentorDetails = {
    institution: '',
    department: '',
    experience: '',
    jobDescription: '',
    email: '',
    guidanceMode: 'Free',
    feeAmount: 0
  };
  hasProfileLoaded = false;
  userId = '';

  private userSubscription!: Subscription;

  constructor(
    private projectService: ProjectService,
    private authService: AuthService,
    private notificationsService: NotificationsService,
    private router: Router
  ) { }

  ngOnInit(): void {
    this.userSubscription = this.authService.currentUser.subscribe(user => {
      if (!user) return;

      if (user.role === 'mentor') {
        this.userId = user.id || user._id;
        this.userName = user.name ? user.name.split(' ')[0] : 'Mentor';
        this.maxStudents = user.maxStudents || 5;
        this.fetchDashboardData();
        this.fetchMentorProfile();
      }
      else if (user.role === 'student') {
        this.router.navigate(['/student/dashboard']);
      }
    });

    this.notificationsService.getNotifications().subscribe(notifs => {
      this.notifications = notifs;
    });
  }

  ngOnDestroy(): void {
    this.userSubscription?.unsubscribe();
  }

  fetchDashboardData(): void {

    this.projectService.getMentorMentees().subscribe({
      next: (mentees) => {
        this.mentees = mentees || [];
        this.menteeCount = this.mentees.length;
      },
      error: (err) => console.error('Error fetching mentees:', err)
    });

    this.projectService.getMentorRequests().subscribe({
      next: (requests) => {
        this.requests = requests || [];
        this.pendingRequests = this.requests.length;
      },
      error: (err) => console.error('Error fetching requests:', err)
    });

    this.projectService.getMentorStats().subscribe({
      next: (stats) => {
        this.completedProjects = stats?.completedProjects || 0;
        this.droppedProjects = stats?.droppedProjects || 0;
        this.rejectedProjects = stats?.rejectedProjects || 0;
      },
      error: (err) => console.error('Error fetching dashboard stats:', err)
    });
  }

  markNotificationAsRead(id: string) {
    this.notificationsService.markAsRead(id);
  }

  clearAllNotifications() {
    this.notificationsService.clearAll();
  }

  fetchMentorProfile(): void {
    if (!this.userId) return;

    // Attempt to load from current user state first
    this.authService.currentUser.subscribe(user => {
      if (user) {
        this.mentorDetails.institution = user.institution || this.mentorDetails.institution;
        this.mentorDetails.department = user.department || this.mentorDetails.department;
        this.mentorDetails.experience = user.experience || this.mentorDetails.experience;
        this.mentorDetails.jobDescription = user.jobDescription || this.mentorDetails.jobDescription;
        this.mentorDetails.email = user.email || this.mentorDetails.email;
        this.mentorDetails.guidanceMode = user.guidanceMode || this.mentorDetails.guidanceMode;
        this.mentorDetails.feeAmount = user.feeAmount !== undefined ? user.feeAmount : this.mentorDetails.feeAmount;
      }
    });

    // Also fetch a fresh profile from the backend to ensure data is never stale
    this.authService.getUserProfile(this.userId).subscribe({
      next: (user: any) => {
        if (user && user._id) {
          this.mentorDetails.institution = user.institution || '';
          this.mentorDetails.department = user.department || '';
          this.mentorDetails.experience = user.experience || '';
          this.mentorDetails.jobDescription = user.jobDescription || '';
          this.mentorDetails.email = user.email || '';
          this.mentorDetails.guidanceMode = user.guidanceMode || 'Free';
          this.mentorDetails.feeAmount = user.feeAmount !== undefined ? user.feeAmount : 0;
        }
      }
    });
  }

  openProfileModal() {
    this.showProfileModal = true;
  }

  saveMentorProfile() {
    this.showProfileModal = false;

    // Immediately update local storage so user sees the change next time
    const userStr = localStorage.getItem('user');
    if (userStr) {
      const userObj = JSON.parse(userStr);
      Object.assign(userObj, this.mentorDetails);
      localStorage.setItem('user', JSON.stringify(userObj));
    }

    // Fire API call in background
    if (this.userId) {
      this.authService.updateMentorProfile(this.userId, this.mentorDetails).subscribe({
        next: (res) => console.log('Profile saved remotely'),
        error: (err) => console.error('Error saving profile remotely:', err)
      });
    }
  }

  viewStudentProfile(studentId: string, studentName: string) {
    // try fetching from API
    this.authService.getUserProfile(studentId).subscribe({
      next: (res: any) => {
        if (res && res._id) {
          this.selectedStudent = res;
        } else {
          this.selectedStudent = { name: studentName, id: studentId, usn: 'Not fetched', domain: 'Not fetched', year: 'N/A' };
        }
      },
      error: () => {
        this.selectedStudent = { name: studentName, id: studentId, usn: 'Not fetched', domain: 'Not fetched', year: 'N/A' };
      }
    });
  }
}