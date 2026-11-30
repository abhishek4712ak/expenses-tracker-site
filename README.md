# 💰 Expense Tracker – Personal Finance Management Web App

A simple and user-friendly **Expense Tracker Web Application** designed to help users manage their daily expenses, set budgets, monitor spending habits, and understand their financial activities in one place.

The application provides an organized dashboard, expense management tools, budget tracking, and downloadable financial reports to make personal finance management easier.

## 🌐 Live Demo

**Live Application:** https://expenses-tracker-site.onrender.com

**GitHub Repository:** https://github.com/abhishek4712ak1-coder/expenses-tracker-site

## ✨ Features

### 📊 Dashboard
- View total budget, total expenses, and remaining budget.
- Monitor weekly, monthly, and yearly spending.
- Visualize expenses through category-wise breakdowns.
- View monthly spending trends.

### 💸 Expense Management
- Add new expenses with title, amount, category, and date.
- View detailed expense records.
- Edit and delete existing expenses.
- Search expenses by title or category.
- Filter expenses by date and custom date range.

### 🎯 Budget Management
- Create and manage personal budgets.
- Set Daily, Weekly, Monthly, and Yearly budgets.
- Track total spending against allocated budgets.
- View remaining budget.
- Edit and delete budgets.

### 📈 Reports & Analytics
- Generate expense reports for different time periods.
- View category-wise spending summaries.
- Analyze payment-method-wise expenses.
- Download reports in PDF format.
- Export financial data to Excel.

### 👤 User Account Management
- User registration and login.
- Secure password hashing.
- JWT-based authentication.
- User profile management.
- Change password functionality.
- Logout functionality.

### 🔔 Notifications
- Dedicated notification section for viewing user notifications.

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| Node.js | Backend runtime |
| Express.js | Server-side framework |
| MongoDB | Database |
| Mongoose | MongoDB object modeling |
| EJS | Dynamic frontend rendering |
| HTML5 | Web page structure |
| CSS3 | Styling and responsive design |
| JavaScript | Application functionality |
| JWT | Authentication |
| bcryptjs | Password hashing |
| PDFKit | PDF report generation |
| ExcelJS | Excel report generation |

## 📂 Project Structure

```text
expenses-tracker-site/
│
├── config/
│   └── db.js
│
├── controllers/
│   ├── auth.controller.js
│   ├── budget.controller.js
│   ├── dashboard.controller.js
│   ├── expense.controller.js
│   ├── notification.controller.js
│   ├── profile.controller.js
│   └── report.controller.js
│
├── models/
│   ├── auth.model.js
│   ├── budget.model.js
│   └── expense.model.js
│
├── public/
│   ├── css/
│   ├── js/
│   └── assets/
│
├── routes/
│   ├── auth.route.js
│   ├── budget.route.js
│   ├── expense.route.js
│   ├── notification.route.js
│   ├── profile.route.js
│   └── report.route.js
│
├── views/
│   ├── accounts/
│   ├── budgets/
│   ├── expenses/
│   └── ...
│
├── .gitignore
├── app.js
├── package.json
└── README.md
```

## ⚙️ Installation & Setup

Follow these steps to run the project locally.

### 1. Clone the Repository

```bash
git clone https://github.com/abhishek4712ak1-coder/expenses-tracker-site.git
```

### 2. Navigate to the Project Directory

```bash
cd expenses-tracker-site
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env` file in the root directory.

Add the following configuration:

```env
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_secret_key
```

Replace the placeholders with your MongoDB connection string and a strong JWT secret.

### 5. Start the Application

For development:

```bash
npm run dev
```

For production:

```bash
npm start
```

### 6. Open in Browser

Visit:

```text
http://localhost:7080
```

## 🗄️ Database

The application uses MongoDB to store user accounts, expenses, and budget information.

Mongoose is used for database connectivity, schema definition, and data management.

## 🔐 Security

- Passwords are hashed using bcryptjs.
- JWT is used for user authentication.
- Authentication tokens are stored in HTTP-only cookies.
- User-specific records are associated with their respective accounts.

Keep your `.env` file private and never upload database credentials or JWT secrets to GitHub.

## 🚀 Future Improvements

- Advanced financial analytics.
- More interactive charts and visualizations.
- Recurring expense management.
- Monthly budget alerts.
- Mobile-friendly improvements.
- Additional report customization.

## 👨‍💻 Developer

**Abhishek Kumar Kushwaha**

Developed as a personal finance management web application to make expense tracking and budget planning easier through technology.

GitHub: [abhishek4712ak1-coder](https://github.com/abhishek4712ak1-coder)

## 📄 License

This project is licensed under the ISC License.

---

⭐ If you find this project useful, consider giving it a star on GitHub!
