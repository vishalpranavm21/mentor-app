import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MentorProjectsComponent } from './mentor-projects.component';

describe('MentorProjectsComponent', () => {
  let component: MentorProjectsComponent;
  let fixture: ComponentFixture<MentorProjectsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MentorProjectsComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(MentorProjectsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
