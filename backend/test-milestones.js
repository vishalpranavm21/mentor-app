const mongoose = require('mongoose');

mongoose.connect('mongodb://127.0.0.1:27017/mentor-student-db').then(async () => {
    const Project = require('./models/Project');
    const p = await Project.findOne();
    if (!p) {
        console.log('No project found.');
        process.exit(0);
    }

    console.log('Project ID:', p._id);
    console.log('Milestones array length:', p.milestones.length);

    p.milestones.forEach((m, idx) => {
        console.log(`Milestone ${idx}:`, m.toObject());
    });

    process.exit(0);
});
