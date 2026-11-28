import mongoose from "mongoose";
import Expense from "../models/expense.model.js";
import Budget from "../models/budget.model.js";

export const dashboardRender = async (req, res) => {
  try {
    if (!req.user) {
      return res.redirect("/auth/login");
    }

    const userId = req.user.id;
    const userObjectId = new mongoose.Types.ObjectId(userId);
    const now = new Date();
    const currentMonth = now.getMonth() + 1; // 1-12
    const currentYear = now.getFullYear();

    // ─── Total Budget (active budgets for current period) ──
    const startOfMonth = new Date(currentYear, currentMonth - 1, 1);
    const endOfMonth = new Date(currentYear, currentMonth, 1);

    const budgetDocs = await Budget.find({
      userId,
      start_date: { $lte: endOfMonth },
      end_date: { $gte: startOfMonth },
    }).lean();

    const total_budget = budgetDocs.reduce((sum, b) => sum + b.amount, 0);

    // ─── Fetch ALL user expenses (for current month to yearly) ──
    const startOfYear = new Date(currentYear, 0, 1);

    // Single fetch for current month expenses (used for monthly spent + total spent)
    const monthExpenses = await Expense.find({
      userId,
      expense_date: { $gte: startOfMonth, $lt: endOfMonth },
    }).lean();

    const total_spent = monthExpenses.reduce((sum, e) => sum + e.amount, 0);

    // ─── Remaining Budget ──────────────────────────────────
    const remaining_budget = Math.max(total_budget - total_spent, 0);
    const budget_utilization =
      total_budget > 0 ? (total_spent / total_budget) * 100 : 0;

    // ─── Weekly Spending ───────────────────────────────────
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay()); // Sunday
    startOfWeek.setHours(0, 0, 0, 0);

    const weekExpenses = await Expense.find({
      userId,
      expense_date: { $gte: startOfWeek },
    }).lean();
    const weekly_spending = weekExpenses.reduce((sum, e) => sum + e.amount, 0);

    // ─── Monthly Spending (same as total_spent for current month) ──
    const monthly_spending = total_spent;

    // ─── Yearly Spending ───────────────────────────────────
    const yearExpenses = await Expense.find({
      userId,
      expense_date: { $gte: startOfYear, $lt: endOfMonth },
    }).lean();
    const yearly_spending = yearExpenses.reduce((sum, e) => sum + e.amount, 0);

    // ─── Category Breakdown (for doughnut chart) ───────────
    // Use aggregate with proper ObjectId casting
    const categoryResult = await Expense.aggregate([
      { $match: { userId: userObjectId } },
      { $group: { _id: "$category", total: { $sum: "$amount" } } },
      { $sort: { total: -1 } },
    ]);

    const category_labels = categoryResult.map((c) => c._id);
    const category_totals = categoryResult.map((c) => c.total);

    // ─── Monthly Spending Trend (last 6 months) ───────────
    const sixMonthsAgo = new Date(now);
    sixMonthsAgo.setMonth(now.getMonth() - 5);
    sixMonthsAgo.setDate(1);
    sixMonthsAgo.setHours(0, 0, 0, 0);

    const monthlyTrendResult = await Expense.aggregate([
      {
        $match: {
          userId: userObjectId,
          expense_date: { $gte: sixMonthsAgo },
        },
      },
      {
        $group: {
          _id: { year: { $year: "$expense_date" }, month: { $month: "$expense_date" } },
          total: { $sum: "$amount" },
        },
      },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
    ]);

    const monthNames = [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ];

    const monthly_labels = monthlyTrendResult.map(
      (m) => monthNames[m._id.month - 1]
    );
    const monthly_totals = monthlyTrendResult.map((m) => m.total);

    res.render("dashboard", {
      title: "Dashboard | Expense Tracker",
      pageTitle: "Dashboard",

      total_budget,
      total_spent,
      remaining_budget,
      budget_utilization,

      weekly_spending,
      monthly_spending,
      yearly_spending,

      category_labels: category_labels.length > 0 ? category_labels : ["No Data"],
      category_totals: category_totals.length > 0 ? category_totals : [0],

      monthly_labels: monthly_labels.length > 0 ? monthly_labels : [monthNames[currentMonth - 1]],
      monthly_totals: monthly_totals.length > 0 ? monthly_totals : [0],
    });
  } catch (error) {
    console.error("Dashboard error:", error);
    res.status(500).send("Internal Server Error");
  }
};
