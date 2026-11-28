


import Budget from "../models/budget.model.js";
import Expense from "../models/expense.model.js";

// ─── Build human-readable message for a budget notification ───
const buildMessage = (budget, spent, percentage, level) => {
  const format = (value) => `₹${Number(value).toFixed(2)}`;

  switch (level) {
    case "exceeded":
      return `${budget.name}: Budget exceeded by ${format(spent - budget.amount)} (${format(spent)} spent of ${format(budget.amount)})`;
    case "danger":
      return `${budget.name}: ${percentage.toFixed(0)}% of budget used (${format(spent)} of ${format(budget.amount)}) — almost over budget!`;
    case "warning":
      return `${budget.name}: ${percentage.toFixed(0)}% of budget used (${format(spent)} of ${format(budget.amount)})`;
    default:
      return `${budget.name}: ${percentage.toFixed(0)}% of budget used`;
  }
};

// ─── Generate notifications from the user's budgets ──────────
const generateNotifications = async (userId) => {
  const budgets = await Budget.find({ userId }).sort({ end_date: 1 }).lean();

  const notifications = [];

  for (const budget of budgets) {
    // Compute total spent within the budget period (same pattern as budget controller)
    const spentResult = await Expense.aggregate([
      {
        $match: {
          userId: userId,
          expense_date: { $gte: budget.start_date, $lte: budget.end_date },
        },
      },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]);

    const spent = spentResult.length > 0 ? spentResult[0].total : 0;
    const percentage = budget.amount > 0 ? (spent / budget.amount) * 100 : 0;

    let level = null;

    if (spent > budget.amount) {
      level = "exceeded";
    } else if (percentage >= 90) {
      level = "danger";
    } else if (percentage >= 75) {
      level = "warning";
    }

    if (level) {
      notifications.push({
        level,
        budgetId: budget._id,
        budgetName: budget.name,
        message: buildMessage(budget, spent, percentage, level),
        createdAt: new Date(),
      });
    }
  }

  // Order: exceeded → danger → warning, then newest first
  const levelOrder = { exceeded: 0, danger: 1, warning: 2 };
  notifications.sort(
    (a, b) =>
      (levelOrder[a.level] ?? 3) - (levelOrder[b.level] ?? 3) ||
      new Date(b.createdAt) - new Date(a.createdAt)
  );

  return notifications;
};

export const NotificationRender = async (req, res) => {
  try {
    if (!req.user) {
      return res.redirect("/auth/login");
    }

    const notifications = await generateNotifications(req.user.id);

    return res.render("notifications/list", {
      title: "Notifications | Expense Tracker",
      pageTitle: "Notifications",
      notifications,
    });
  } catch (error) {
    console.error("Notification render error:", error);
    return res.status(500).send("Internal Server Error");
  }
};
