// Student deletes their own milestone submission
exports.deleteMilestoneSubmission = async (req, res) => {
    try {
        const { projectId, milestoneId } = req.body;
        const userId = req.user.id;
        // Find project and ensure student owns it
        const project = await Project.findById(projectId);
        if (!project) return res.status(404).json({ message: 'Project not found' });
        if (String(project.student) !== String(userId)) {
            return res.status(403).json({ message: 'Not authorized' });
        }
        // Find milestone
        const milestone = project.milestones.id(milestoneId);
        if (!milestone) return res.status(404).json({ message: 'Milestone not found' });
        // Only allow delete if status is 'submitted'
        if (milestone.status !== 'submitted') {
            return res.status(400).json({ message: 'Can only delete submitted milestones' });
        }
        // Remove milestone
        milestone.remove();
        await project.save();
        res.json({ message: 'Milestone submission deleted' });
    } catch (err) {
        console.error('Delete milestone submission error:', err);
        res.status(500).json({ message: 'Server error' });
    }
};
const Project = require('../models/Project');
const { Student, Mentor } = require('../models/User');
const Notification = require('../models/Notification');
const { gatherKeywords, normalizeKeywordInput, scoreMentor } = require('../utils/keywordMatch');

exports.createProject = async (req, res) => {
    try {
        // 1️⃣ Ensure only students can create projects
        if (req.user.role !== 'student') {
            return res.status(403).json({ message: 'Only students can create projects' });
        }

        // 2️⃣ Extract data from request body
        const {
            title,
            idea,
            guidanceNeeded,
            keywords,
            mentorId
        } = req.body;

        // 3️⃣ Basic validation
        if (!title || !idea) {
            return res.status(400).json({ message: 'Title and idea are required' });
        }


        // 4️⃣ Prevent duplicate projects for the same student (case-insensitive)
        let existing = await Project.findOne({
            student: req.user.id,
            title: { $regex: new RegExp('^' + title + '$', 'i') }
        });
        if (existing) {
            if (['approved', 'in_progress', 'completed'].includes(existing.status)) {
                return res.status(409).json({ message: 'A project with this title is already approved or active.' });
            }
            // Update the existing project instead of failing
            existing.idea = idea || existing.idea;
            existing.guidanceNeeded = guidanceNeeded || existing.guidanceNeeded;
            if (keywords && keywords.length > 0) existing.keywords = keywords;

            if (mentorId) {
                existing.mentor = mentorId;
                existing.status = 'pending';
            }

            await existing.save();
            await existing.populate('mentor', 'name email');

            if (mentorId) {
                const notifTitle = '📋 New Mentorship Request';
                const notifBody = `${req.user.name} requested mentorship on "${title}".`;
                const newNotif = new Notification({
                    receiverId: mentorId,
                    title: notifTitle,
                    body: notifBody,
                    type: 'info',
                    mentorId: req.user.id,
                    mentorName: req.user.name
                });
                await newNotif.save();
                const io = req.app.get('io');
                if (io) {
                    io.to(String(mentorId)).emit('notification', {
                        _id: newNotif._id,
                        title: notifTitle,
                        body: notifBody,
                        type: 'info',
                        mentorId: req.user.id,
                        mentorName: req.user.name,
                        receiverId: String(mentorId)
                    });
                }
            }
            return res.status(200).json(existing);
        }

        // 5️⃣ Create project WITH mentorship request
        const project = new Project({
            title,
            idea,
            guidanceNeeded,
            keywords,
            student: req.user.id,   // 🔐 from JWT
            mentor: mentorId || null,  // ⭐ ASSIGN MENTOR IF STUDENT EXPLICITLY SELECTS ONE
            status: mentorId ? 'pending' : 'draft'  // 'draft' if no mentor, 'pending' if mentor selected
        });

        // 6️⃣ Save to DB
        await project.save();

        // 7️⃣ Populate mentor info before responding
        await project.populate('mentor', 'name email');

        // 7️⃣ Notify mentor if assigned
        if (mentorId) {
            const notifTitle = '📋 New Mentorship Request';
            const notifBody = `${req.user.name} requested mentorship on "${title}".`;

            // Save to DB
            const newNotif = new Notification({
                receiverId: mentorId,
                title: notifTitle,
                body: notifBody,
                type: 'info',
                mentorId: req.user.id,
                mentorName: req.user.name
            });
            await newNotif.save();

            const io = req.app.get('io');
            if (io) {
                io.to(String(mentorId)).emit('notification', {
                    _id: newNotif._id,
                    title: notifTitle,
                    body: notifBody,
                    type: 'info',
                    mentorId: req.user.id, // Store student info in 'mentorId' field for unified chat routing
                    mentorName: req.user.name,
                    receiverId: String(mentorId)
                });
            }
        }

        // 8️⃣ Respond
        res.status(201).json(project);

    } catch (error) {
        console.error('CREATE PROJECT ERROR:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.getStudentProjects = async (req, res) => {
    try {
        const projects = await Project.find({ student: req.user.id })
            .populate('mentor', 'name email')
            .sort({ createdAt: -1 });
        res.json(projects);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.getMentorRequests = async (req, res) => {
    try {
        const mentorId = req.user.id;
        const projects = await Project.find({
            mentor: mentorId,
            status: 'pending'
        }).populate('student', 'name email domain specialization');
        res.json(projects);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.respondToRequest = async (req, res) => {
    try {
        const { projectId, status } = req.body;
        const mentorId = req.user.id;

        if (!['approved', 'rejected'].includes(status)) {
            return res.status(400).json({ message: 'Invalid status' });
        }

        const project = await Project.findById(projectId);
        if (!project) {
            return res.status(404).json({ message: 'Project not found' });
        }

        if (status === 'approved') {
            // Check intake limit
            const mentor = await Mentor.findById(mentorId);
            const currentMenteeCount = await Project.countDocuments({
                mentor: mentorId,
                status: { $in: ['approved', 'in_progress'] }
            });

            if (currentMenteeCount >= mentor.maxStudents) {
                return res.status(400).json({
                    message: `Intake limit reached. You can only guide up to ${mentor.maxStudents} students.`
                });
            }

            project.status = status === 'approved' ? 'approved' : 'rejected';
            if (status === 'approved') project.mentor = mentorId;
        } else {
            project.status = 'rejected';
        }

        await project.save();

        // Fetch mentor details for notification name if not in req.user
        const mentor = await Mentor.findById(mentorId);
        const mentorDisplayName = req.user.name || (mentor ? mentor.name : 'Mentor');

        // IMPORTANT: Send notification to the STUDENT, not the mentor
        // Use the project's student ID as the recipient
        const studentId = project.student;

        // Emit notification to STUDENT only
        // Emit notification to both parties for a complete experience
        const io = req.app.get('io');
        if (io) {
            // 1. Notify STUDENT
            const studentNotifData = {
                receiverId: studentId,
                title: status === 'approved' ? '✅ Project Request Accepted' : '❌ Project Request Rejected',
                body: status === 'approved'
                    ? "Your project request has been accepted by the respective mentor."
                    : `${mentorDisplayName} declined your mentorship request.`,
                type: status === 'approved' ? 'success' : 'warning',
                mentorId: mentorId,
                mentorName: mentorDisplayName
            };
            const studentNotif = new Notification(studentNotifData);
            await studentNotif.save();
            io.to(String(studentId)).emit('notification', { ...studentNotifData, _id: studentNotif._id });

            // 2. Notify MENTOR
            const mentorNotifData = {
                receiverId: mentorId,
                title: status === 'approved' ? '✅ Success' : 'ℹ️ Request Processed',
                body: status === 'approved'
                    ? `You are now guiding "${project.title}".`
                    : `You have declined the request for "${project.title}".`,
                type: 'info'
            };
            const mentorNotif = new Notification(mentorNotifData);
            await mentorNotif.save();
            io.to(String(mentorId)).emit('notification', { ...mentorNotifData, _id: mentorNotif._id });
        }

        res.json(project);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.getMentorMentees = async (req, res) => {
    try {
        const projects = await Project.find({
            mentor: req.user.id,
            status: { $in: ['approved', 'in_progress'] }
        }).populate('student', 'name email usn domain specialization');
        res.json(projects);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.getAllMentorProjects = async (req, res) => {
    try {
        const projects = await Project.find({
            mentor: req.user.id
        }).populate('student', 'name email usn domain specialization');
        res.json(projects);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

const updateProjectProgress = async (project) => {
    try {
        if (!project || !project.milestones || project.milestones.length === 0) {
            // Requirement: If no milestones, progress is 100% if completed, else 0%
            project.progress = project.status === 'completed' ? 100 : 0;
            return project;
        }

        // Each milestone is worth 100 points
        // 'completed' = 100 points
        // 'submitted' = 50 points (immediate progress reflected)
        // 'pending' = 0 points

        const totalPoints = project.milestones.length * 100;
        let earnedPoints = 0;

        project.milestones.forEach(m => {
            if (m.status === 'completed') earnedPoints += 100;
            else if (m.status === 'submitted') earnedPoints += 50;
        });

        const progress = Math.round((earnedPoints / totalPoints) * 100);

        project.progress = progress;
        if (progress === 100) project.status = 'completed';
        else if (progress > 0) project.status = 'in_progress';

        return project;
    } catch (err) {
        console.error('Error in updateProjectProgress:', err);
        throw err;
    }
};

exports.addMilestone = async (req, res) => {
    try {
        const { projectId, title, description, dueDate } = req.body;
        console.log(`Adding milestone to project ${projectId} by mentor ${req.user.id}`);

        let parsedDate = null;
        if (dueDate) {
            // Handle various date formats (e.g., DD-MM-YYYY or YYYY-MM-DD)
            const parts = dueDate.split(/[-/]/);
            if (parts.length === 3) {
                if (parts[0].length === 4) { // YYYY-MM-DD
                    parsedDate = new Date(parts[0], parts[1] - 1, parts[2]);
                } else { // DD-MM-YYYY
                    parsedDate = new Date(parts[2], parts[1] - 1, parts[0]);
                }
            } else {
                parsedDate = new Date(dueDate);
            }
        }

        if (dueDate && parsedDate && isNaN(parsedDate.getTime())) {
            console.error('Invalid date received:', dueDate);
            return res.status(400).json({ message: 'Invalid due date format' });
        }

        const project = await Project.findById(projectId);
        if (!project) {
            console.error('Project not found:', projectId);
            return res.status(404).json({ message: 'Project not found' });
        }

        // Safety check for mentor
        if (!project.mentor || project.mentor.toString() !== req.user.id) {
            console.error('Mentor authorization failed. Project mentor:', project.mentor, 'Req user:', req.user.id);
            return res.status(401).json({ message: 'Not authorized' });
        }

        const newMilestoneObj = {
            title,
            description,
            dueDate: parsedDate,
            status: 'pending'
        };
        console.log('Pushing new milestone:', newMilestoneObj);
        project.milestones.push(newMilestoneObj);

        await updateProjectProgress(project);

        try {
            await project.save();
        } catch (saveErr) {
            console.error('Validation error! Current milestones array:', JSON.stringify(project.milestones, null, 2));
            throw saveErr; // Rethrow to be caught by the outer catch
        }

        // Emit notification to student
        const io = req.app.get('io');
        if (io && project.student) {
            const mentorName = req.user.name || 'Mentor';
            const due = parsedDate ? ` to be submitted on ${parsedDate.toLocaleDateString()}` : '';

            const notifData = {
                receiverId: String(project.student),
                title: '📌 New Milestone Set',
                body: `${mentorName} has set a milestone${due}.`,
                type: 'info',
                mentorId: req.user.id,
                mentorName
            };
            const notif = new Notification(notifData);
            await notif.save();

            io.to(String(project.student)).emit('notification', { ...notifData, _id: notif._id });
        }

        console.log('Milestone added successfully');
        res.json(project);
    } catch (err) {
        console.error('Detailed error in addMilestone:', err);
        res.status(500).json({ message: `Server error: ${err.message}` });
    }
};

// Mentor-only: Delete milestone
exports.deleteMilestone = async (req, res) => {
    try {
        const { projectId, milestoneId } = req.body;
        const project = await Project.findById(projectId);
        if (!project) return res.status(404).json({ message: 'Project not found' });
        if (!project.mentor || project.mentor.toString() !== req.user.id) {
            return res.status(401).json({ message: 'Not authorized' });
        }
        const milestone = project.milestones.id(milestoneId);
        if (!milestone) return res.status(404).json({ message: 'Milestone not found' });
        project.milestones.pull(milestoneId);
        await updateProjectProgress(project);
        await project.save();
        res.json({ milestones: project.milestones, progress: project.progress });
    } catch (err) {
        console.error('Error deleting milestone:', err);
        res.status(500).json({ message: `Server error: ${err.message}` });
    }
};

exports.submitMilestone = async (req, res) => {
    try {
        const { projectId, milestoneId, submission } = req.body;
        const project = await Project.findById(projectId);

        if (!project) return res.status(404).json({ message: 'Project not found' });
        if (project.student.toString() !== req.user.id) return res.status(401).json({ message: 'Not authorized' });

        const milestone = project.milestones.id(milestoneId);
        if (!milestone) return res.status(404).json({ message: 'Milestone not found' });

        milestone.submission = submission;
        milestone.status = 'submitted';
        milestone.updatedAt = Date.now();

        await updateProjectProgress(project);
        await project.save();

        // Notify mentor
        const io = req.app.get('io');
        if (io && project.mentor) {
            const notifData = {
                receiverId: String(project.mentor),
                title: '📤 Milestone Submitted',
                body: `${req.user.name} has submitted work for "${milestone.title}".`,
                type: 'info',
                mentorId: req.user.id, // Student ID
                mentorName: req.user.name
            };
            const notif = new Notification(notifData);
            await notif.save();
            io.to(String(project.mentor)).emit('notification', { ...notifData, _id: notif._id });
        }

        res.json(project);
    } catch (err) {
        console.error('Detailed error in submitMilestone:', err);
        res.status(500).json({ message: `Server error: ${err.message}` });
    }
};

exports.submitMilestoneFile = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: 'No file uploaded' });
        }

        const { projectId, milestoneId } = req.body;
        const project = await Project.findById(projectId);

        if (!project) return res.status(404).json({ message: 'Project not found' });
        if (project.student.toString() !== req.user.id) return res.status(401).json({ message: 'Not authorized' });

        const milestone = project.milestones.id(milestoneId);
        if (!milestone) return res.status(404).json({ message: 'Milestone not found' });

        // Store the file path
        const fileUrl = `/uploads/${req.file.filename}`;
        milestone.submission = fileUrl;
        milestone.status = 'submitted';
        milestone.updatedAt = Date.now();

        await updateProjectProgress(project);
        await project.save();

        // Notify mentor
        const io = req.app.get('io');
        if (io && project.mentor) {
            const notifData = {
                receiverId: String(project.mentor),
                title: '📎 Milestone File Submitted',
                body: `${req.user.name} uploaded a file for "${milestone.title}".`,
                type: 'info',
                mentorId: req.user.id, // Student ID
                mentorName: req.user.name
            };
            const notif = new Notification(notifData);
            await notif.save();
            io.to(String(project.mentor)).emit('notification', { ...notifData, _id: notif._id });
        }

        res.json({ project, fileUrl });
    } catch (err) {
        console.error('Detailed error in submitMilestoneFile:', err);
        res.status(500).json({ message: `Server error: ${err.message}` });
    }
};

exports.cancelSubmission = async (req, res) => {
    try {
        const { projectId, milestoneId } = req.body;
        const project = await Project.findById(projectId);

        if (!project) return res.status(404).json({ message: 'Project not found' });
        if (project.student.toString() !== req.user.id) return res.status(401).json({ message: 'Not authorized' });

        const milestone = project.milestones.id(milestoneId);
        if (!milestone) return res.status(404).json({ message: 'Milestone not found' });

        if (milestone.status === 'completed') {
            return res.status(400).json({ message: 'Cannot cancel a completed milestone' });
        }

        milestone.submission = null;
        milestone.status = 'pending';
        milestone.updatedAt = Date.now();

        await updateProjectProgress(project);
        await project.save();
        res.json(project);
    } catch (err) {
        console.error('Detailed error in cancelSubmission:', err);
        res.status(500).json({ message: `Server error: ${err.message}` });
    }
};

exports.evaluateMilestone = async (req, res) => {
    try {
        const { projectId, milestoneId, status, feedback } = req.body;
        const project = await Project.findById(projectId);

        if (!project) return res.status(404).json({ message: 'Project not found' });

        if (!project.mentor || project.mentor.toString() !== req.user.id) {
            return res.status(401).json({ message: 'Not authorized' });
        }

        const milestone = project.milestones.id(milestoneId);
        if (!milestone) return res.status(404).json({ message: 'Milestone not found' });

        milestone.status = status; // 'completed' or 'pending' (if rejected)
        milestone.feedback = feedback;
        milestone.updatedAt = Date.now();

        await project.save();

        // Emit notification
        const io = req.app.get('io');
        if (io) {
            const notifData = {
                receiverId: String(project.student),
                title: status === 'completed' ? '✅ Milestone Approved' : '❌ Milestone Rejected',
                body: status === 'completed'
                    ? `Milestone "${milestone.title}" has been approved!`
                    : `Milestone "${milestone.title}" needs revision.`,
                type: status === 'completed' ? 'success' : 'warning'
            };
            const notif = new Notification(notifData);
            await notif.save();
            io.to(String(project.student)).emit('notification', { ...notifData, _id: notif._id });
        }

        res.json(project);
    } catch (err) {
        console.error('Detailed error in evaluateMilestone:', err);
        res.status(500).json({ message: `Server error: ${err.message}` });
    }
};

exports.updateProject = async (req, res) => {
    try {
        const { title, idea, guidanceNeeded, keywords, mentorId } = req.body;
        const projectId = req.params.id;
        const studentId = req.user.id;

        let project = await Project.findById(projectId);
        if (!project) {
            return res.status(404).json({ message: 'Project not found' });
        }

        // Check if user is the owner
        if (project.student.toString() !== studentId) {
            return res.status(401).json({ message: 'User not authorized' });
        }

        const updateData = { title, idea, guidanceNeeded, keywords };
        if (mentorId) {
            updateData.mentor = mentorId;
            updateData.status = 'pending';
        }

        project = await Project.findByIdAndUpdate(
            projectId,
            { $set: updateData },
            { new: true }
        ).populate('mentor', 'name email');

        res.json(project);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.deleteProject = async (req, res) => {
    try {
        const projectId = req.params.id;
        const project = await Project.findById(projectId);

        if (!project) {
            return res.status(404).json({ message: 'Project not found' });
        }

        // Check ownership
        if (project.student.toString() !== req.user.id) {
            return res.status(401).json({ message: 'Not authorized' });
        }

        await Project.findByIdAndDelete(projectId);

        // Optional: Remove from Student's project array if you maintained that relationship
        await Student.findByIdAndUpdate(req.user.id, {
            $pull: { projects: projectId }
        });

        res.json({ message: 'Project deleted successfully' });
    } catch (err) {
        console.error('Error deleting project:', err);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.getSuggestedMentors = async (req, res) => {
    try {
        const project = await Project.findById(req.params.projectId).lean();
        if (!project) return res.status(404).json({ message: 'Project not found' });

        const searchKeywords = gatherKeywords(
            project.keywords,
            project.idea,
            project.guidanceNeeded,
            project.title
        );
        if (searchKeywords.length === 0) {
            return res.json([]);
        }

        const mentors = await Mentor.find({}).select('name email summary expertise shortDescription domain jobDescription').lean();
        const suggestedMentors = mentors
            .map(mentor => {
                const { score, matchedKeywords } = scoreMentor(mentor, searchKeywords);
                return {
                    ...mentor,
                    id: mentor._id,
                    matchScore: score,
                    matchedKeywords
                };
            })
            .filter(m => m.matchScore > 0)
            .sort((a, b) => b.matchScore - a.matchScore);

        res.json(suggestedMentors.slice(0, 10));
    } catch (err) {
        console.error('Error getting suggested mentors:', err);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.getSuggestedMentorsByQuery = async (req, res) => {
    try {
        const raw = req.query.keywords || req.query.q || '';
        const searchKeywords = normalizeKeywordInput(raw);
        if (searchKeywords.length === 0) {
            return res.json([]);
        }
        const mentors = await Mentor.find({}).select('name email summary expertise shortDescription domain jobDescription').lean();
        const suggestedMentors = mentors
            .map(mentor => {
                const { score, matchedKeywords } = scoreMentor(mentor, searchKeywords);
                return {
                    ...mentor,
                    id: mentor._id,
                    matchScore: score,
                    matchedKeywords
                };
            })
            .filter(m => m.matchScore > 0)
            .sort((a, b) => b.matchScore - a.matchScore);
        res.json(suggestedMentors.slice(0, 10));
    } catch (err) {
        console.error('Error getSuggestedMentorsByQuery:', err);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.getSuggestedMentorsByKeywords = async (req, res) => {
    try {
        const searchKeywords = normalizeKeywordInput(req.body.keywords || req.body.keyword || '');
        if (searchKeywords.length === 0) {
            return res.json([]);
        }

        const mentors = await Mentor.find({}).select('name email summary expertise shortDescription domain jobDescription').lean();
        const suggestedMentors = mentors
            .map(mentor => {
                const { score, matchedKeywords } = scoreMentor(mentor, searchKeywords);
                return {
                    ...mentor,
                    id: mentor._id,
                    matchScore: score,
                    matchedKeywords
                };
            })
            .filter(m => m.matchScore > 0)
            .sort((a, b) => b.matchScore - a.matchScore);

        res.json(suggestedMentors.slice(0, 10));
    } catch (err) {
        console.error('Error getting suggested mentors by keywords:', err);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.dropProjectMentor = async (req, res) => {
    try {
        const { projectId } = req.body;
        const project = await Project.findById(projectId);

        if (!project) return res.status(404).json({ message: 'Project not found' });
        if (!project.mentor || project.mentor.toString() !== req.user.id) {
            return res.status(401).json({ message: 'Not authorized' });
        }

        project.status = 'dropped_by_mentor';
        await project.save();

        res.json(project);
    } catch (err) {
        console.error('Detailed error in dropProjectMentor:', err);
        res.status(500).json({ message: `Server error: ${err.message}` });
    }
};

exports.dropProjectStudent = async (req, res) => {
    try {
        const { projectId } = req.body;
        const project = await Project.findById(projectId);

        if (!project) return res.status(404).json({ message: 'Project not found' });
        if (project.student.toString() !== req.user.id) {
            return res.status(401).json({ message: 'Not authorized' });
        }

        project.status = 'dropped_by_student';
        await project.save();

        res.json(project);
    } catch (err) {
        console.error('Detailed error in dropProjectStudent:', err);
        res.status(500).json({ message: `Server error: ${err.message}` });
    }
};

exports.completeMentorship = async (req, res) => {
    try {
        const { projectId } = req.body;
        const project = await Project.findById(projectId);

        if (!project) return res.status(404).json({ message: 'Project not found' });
        if (!project.mentor || project.mentor.toString() !== req.user.id) {
            return res.status(401).json({ message: 'Not authorized' });
        }

        project.status = 'completed';
        project.progress = 100;
        await project.save();

        res.json(project);
    } catch (err) {
        console.error('Detailed error in completeMentorship:', err);
        res.status(500).json({ message: `Server error: ${err.message}` });
    }
};

// Check for overdue milestones and send notifications
exports.checkMilestoneDeadlines = async (req, res) => {
    try {
        const now = new Date();

        // Find all projects with pending milestones that are overdue
        const projects = await Project.find({
            status: 'approved',
            milestones: {
                $elemMatch: {
                    status: 'pending',
                    dueDate: { $lt: now }
                }
            }
        }).populate('student', 'name _id');

        const io = req.app.get('io');

        // For each overdue milestone, send a notification to the student
        for (const project of projects) {
            const overdueMillestones = project.milestones.filter(m =>
                m.status === 'pending' && m.dueDate && new Date(m.dueDate) < now
            );

            for (const milestone of overdueMillestones) {
                if (io) {
                    const notifData = {
                        receiverId: String(project.student._id),
                        title: '⏰ Milestone Overdue',
                        body: `Milestone "${milestone.title}" was due on ${new Date(milestone.dueDate).toLocaleDateString()}. Please submit your work.`,
                        type: 'warning',
                        mentorId: project.mentor
                    };
                    const notif = new Notification(notifData);
                    await notif.save();
                    io.to(String(project.student._id)).emit('notification', { ...notifData, _id: notif._id });
                }
            }
        }

        res.json({
            message: 'Deadline check completed',
            projectsWithOverdueMillestones: projects.length
        });
    } catch (err) {
        console.error('Error checking milestone deadlines:', err);
        res.status(500).json({ message: 'Server error' });
    }
};

exports.getMentorStats = async (req, res) => {
    try {
        const mentorId = req.user.id;

        const activeCount = await Project.countDocuments({
            mentor: mentorId,
            status: { $in: ['approved', 'in_progress'] }
        });

        const pendingCount = await Project.countDocuments({
            mentor: mentorId,
            status: 'pending'
        });

        const completedCount = await Project.countDocuments({
            mentor: mentorId,
            status: 'completed'
        });

        const droppedCount = await Project.countDocuments({
            mentor: mentorId,
            status: { $in: ['dropped_by_mentor', 'dropped_by_student'] }
        });

        const rejectedCount = await Project.countDocuments({
            mentor: mentorId,
            status: 'rejected'
        });

        res.json({
            activeMentees: activeCount,
            pendingRequests: pendingCount,
            completedProjects: completedCount,
            droppedProjects: droppedCount,
            rejectedProjects: rejectedCount
        });
    } catch (err) {
        console.error('Error fetching mentor stats:', err);
        res.status(500).json({ message: 'Server error' });
    }
};
