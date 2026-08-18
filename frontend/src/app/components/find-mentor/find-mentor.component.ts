import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink, Router, ActivatedRoute } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { ProjectService } from '../../services/project.service';
import { ChatNotificationBadgeComponent } from '../chat/chat-notification-badge.component';

@Component({
    selector: 'app-find-mentor',
    standalone: true,
    imports: [CommonModule, FormsModule, RouterLink, ChatNotificationBadgeComponent],
    templateUrl: './find-mentor.component.html',
    styleUrls: ['./find-mentor.component.css']
})
export class FindMentorComponent implements OnInit {
    // Vibrant Redesign Properties
    filters = {
        name: '',
        domain: '',
        specialization: ''
    };
    loading: boolean = false;
    domains: string[] = ['IT', 'Business', 'Health', 'Engineering'];
    specializations: string[] = ['AI/ML', 'Cloud', 'Data Science', 'Security', 'Frontend', 'Backend'];

    mentors: any[] = [];
    filteredMentors: any[] = [];

    showRequestModal: boolean = false;
    selectedMentor: any = null;
    requestData = {
        title: '',
        idea: '',
        guidanceNeeded: ''
    };
    isSending: boolean = false;

    selectedProjectId: string = '';
    myProjects: any[] = [];

    constructor(
        private http: HttpClient,
        private router: Router,
        private route: ActivatedRoute,
        private projectService: ProjectService
    ) { }

    ngOnInit(): void {
        this.loadMentors();
        this.loadMyProjects();
        this.checkQueryParams();
    }

    loadMyProjects(): void {
        this.projectService.getStudentProjects().subscribe({
            next: (projects) => {
                // Filter out projects that are already approved or completed
                this.myProjects = projects.filter((p: any) => p.status !== 'approved' && p.status !== 'completed' && p.status !== 'in_progress');
            },
            error: (err) => console.error('Error loading projects:', err)
        });
    }

    checkQueryParams(): void {
        this.route.queryParams.subscribe(params => {
            const mentorId = params['mentorId'];
            const autoOpen = params['autoOpen'];

            if (mentorId && autoOpen === 'true') {
                this.prefillAndOpen(mentorId);
            }
        });
    }

    prefillAndOpen(mentorId: string): void {
        // Fetch current projects to pre-fill the request
        this.projectService.getStudentProjects().subscribe({
            next: (projects) => {
                if (projects && projects.length > 0) {
                    const primaryProject = projects.find((p: any) => p.mentor) || projects[0];
                    this.requestData.title = primaryProject.title;
                    this.requestData.idea = primaryProject.idea;
                    this.requestData.guidanceNeeded = primaryProject.guidanceNeeded || '';
                }
                this.waitForMentorsAndOpen(mentorId);
            }
        });
    }

    waitForMentorsAndOpen(mentorId: string): void {
        const check = () => {
            if (this.mentors.length > 0) {
                const mentor = this.mentors.find(m => m._id === mentorId);
                if (mentor) {
                    this.openRequestModal(mentor);
                }
            } else {
                setTimeout(check, 100);
            }
        };
        check();
    }

    loadMentors(): void {
        this.loading = true;
        this.http.get<any[]>(`http://${window.location.hostname}:5000/api/auth/mentors`, {
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token') || ''}` }
        }).subscribe({
            next: (data) => {
                this.mentors = data;
                this.filteredMentors = [...this.mentors];
                this.loadSuggestedMentors();
                this.loading = false;
            },
            error: (err) => {
                console.error('Error fetching mentors:', err);
                this.loading = false;
            }
        });
    }

    loadSuggestedMentors(): void {
        // Try to get suggested mentors based on the current project's keywords
        this.projectService.getStudentProjects().subscribe({
            next: (projects) => {
                if (projects && projects.length > 0) {
                    const lastProject = projects[0];
                    if (lastProject.keywords && lastProject.keywords.length > 0) {
                        this.projectService.getSuggestionsByKeywords(lastProject.keywords).subscribe({
                            next: (suggestedMentors) => {
                                // Merge suggested mentors with match scores
                                this.mentors = this.mentors.map((mentor: any) => {
                                    const suggested = suggestedMentors.find((s: any) => s._id === mentor._id);
                                    return {
                                        ...mentor,
                                        matchScore: suggested?.matchScore || 0,
                                        matchedKeywords: suggested?.matchedKeywords || []
                                    };
                                });
                                // Sort by match score
                                this.mentors.sort((a: any, b: any) => (b.matchScore || 0) - (a.matchScore || 0));
                                this.filteredMentors = [...this.mentors];
                            },
                            error: (err) => console.error('Error loading suggested mentors:', err)
                        });
                    }
                }
            },
            error: (err) => console.error('Error getting projects:', err)
        });
    }

    onFilterChange(): void {
        this.filteredMentors = this.mentors.filter(mentor => {
            const nameMatch = !this.filters.name ||
                mentor.name.toLowerCase().includes(this.filters.name.toLowerCase()) ||
                (mentor.expertise && mentor.expertise.some((e: any) => e.toLowerCase().includes(this.filters.name.toLowerCase())));

            const domainMatch = !this.filters.domain || mentor.domain === this.filters.domain;
            const specMatch = !this.filters.specialization ||
                (mentor.expertise && mentor.expertise.includes(this.filters.specialization));

            return nameMatch && domainMatch && specMatch;
        });

        this.filteredMentors.sort((a, b) => (b.matchScore || 0) - (a.matchScore || 0));
    }

    viewProfile(mentor: any): void {
        this.openRequestModal(mentor);
    }

    openRequestModal(mentor: any): void {
        this.selectedMentor = mentor;
        this.showRequestModal = true;
    }

    closeRequestModal(): void {
        this.showRequestModal = false;
        this.selectedMentor = null;
        this.requestData = { title: '', idea: '', guidanceNeeded: '' };
    }

    sendRequest(): void {
        if (!this.selectedProjectId) return;

        this.isSending = true;

        this.projectService.updateProject(this.selectedProjectId, { mentorId: this.selectedMentor._id }).subscribe({
            next: (res) => {
                alert('Mentorship request sent successfully!');
                this.isSending = false;
                this.closeRequestModal();
            },
            error: (err) => {
                console.error('Error sending request:', err);
                alert('Failed to send request. Please try again.');
                this.isSending = false;
            }
        });
    }

    connectMentor(mentor: any): void {
        // Navigate to chat with the mentor ID as a query parameter
        this.router.navigate(['/chat'], { queryParams: { mentorId: mentor._id } });
    }
}
