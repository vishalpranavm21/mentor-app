# 🚀 Project Pilot (Mentor-App)

**Project Pilot** is a full-stack Mentorship and Project Guidance platform built to connect students with experienced mentors. It streamlines the entire process of finding a mentor, pitching project ideas, requesting guidance, communicating in real-time, and handling payments safely.

---

## ✨ Key Features

### 🎓 For Students
*   **Intelligent Mentor Matching:** Find mentors based on your project keywords, domain, and required skills.
*   **Project Pitching:** Easily submit your project idea, title, and guidance requirements to potential mentors.
*   **Real-time Communication:** Chat instantly with your approved mentors to discuss project progress.
*   **Seamless Payments:** Receive dynamic payment requests in the chat and securely pay for guidance using **Razorpay Checkout**.

### 💼 For Mentors
*   **Mentee Management:** Track active mentees, view their project progress, and manage your maximum slot capacity.
*   **Request Inbox:** Review incoming mentorship requests and view detailed student profiles before accepting.
*   **Automated Payment Requests:** Request fees from students effortlessly by triggering an interactive payment card directly inside the chat window.
*   **Real-time Notifications:** Get instantly notified of new requests, messages, and successful payments.

---

## 🛠️ Technology Stack

**Frontend:**
*   **Framework:** Angular 17+ (Standalone Components)
*   **Styling:** Custom CSS with modern, glassmorphic UI elements
*   **Payment Gateway UI:** Razorpay

**Backend:**
*   **Framework:** Node.js with Express.js
*   **Database:** MongoDB & Mongoose
*   **Authentication:** JSON Web Tokens (JWT)
*   **Real-time engine:** Socket.io
*   **Payment Gateway API:** Razorpay API

---

## ⚙️ Local Setup & Installation

### 1. Clone the repository
```bash
git clone https://github.com/your-username/your-repo-name.git
cd mentor-app-main
```

### 2. Backend Setup
```bash
cd backend
npm install
```
Create a `.env` file in the backend folder:
```env
MONGODB_URI=mongodb://127.0.0.1:27017/mentor-student-db
JWT_SECRET=Vishal@123
RAZORPAY_KEY_ID=your_razorpay_test_key
RAZORPAY_KEY_SECRET=your_razorpay_test_secret
```
Run the backend server:
```bash
npm start
```

### 3. Frontend Setup
Open a new terminal and navigate to the frontend folder:
```bash
cd frontend
npm install
```
Run the Angular development server:
```bash
npm start
```

*The application will now be running on `http://localhost:4200/` and the backend API on `http://localhost:5000/`.*

---

## 🤝 Contributing
Contributions, issues, and feature requests are welcome! Feel free to check the issues page.
