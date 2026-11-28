import Budget from "../models/budget.model.js";
import Expense from "../models/expense.model.js";

export const list = async (req, res) => {
  try {
    if (!req.user) {
      return res.redirect("/auth/login");
    }

    const userId = req.user.id;
    const budgets = await Budget.find({ userId }).sort({ createdAt: -1 }).lean();

    // Calculate spent and remaining for each budget
    const budgetsWithSpent = await Promise.all(
      budgets.map(async (budget) => {
        const spentResult = await Expense.aggregate([
          {
            $match: {
              userId: userId,
              expense_date: {
                $gte: budget.start_date,
                $lte: budget.end_date,
              },
            },
          },
          { $group: { _id: null, total: { $sum: "$amount" } } },
        ]);
        const spent_amount = spentResult.length > 0 ? spentResult[0].total : 0;
        return {
          ...budget,
          spent_amount,
          remaining_amount: Math.max(budget.amount - spent_amount, 0),
        };
      })
    );

    res.render("budgets/list", {
      title: "Budgets | Expense Tracker",
      pageTitle: "Budgets",
      budgets: budgetsWithSpent,
    });
  } catch (error) {
    console.error("Budget list error:", error);
    res.status(500).send("Internal Server Error");
  }
};

export const createRender = async (req, res) => {
  if (!req.user) {
    return res.redirect("/auth/login");
  }

  res.render("budgets/form", {
    title: "Create Budget | Expense Tracker",
    pageTitle: "Create Budget",
    budget: null,
  });
};

export const create = async (req, res) => {
  try {
    if (!req.user) {
      return res.redirect("/auth/login");
    }

    const userId = req.user.id;
    const { name, amount, budget_type, start_date, end_date, notes } = req.body;

    if (!name || !amount || !budget_type || !start_date || !end_date) {
      return res.status(400).json({ error: "Name, amount, budget type, start date, and end date are required" });
    }

    await Budget.create({
      userId,
      name,
      amount: Number(amount),
      budget_type,
      start_date: new Date(start_date),
      end_date: new Date(end_date),
      notes: notes || "",
    });

    res.redirect("/user/budgets");
  } catch (error) {
    console.error("Budget create error:", error);
    res.status(500).send("Internal Server Error");
  }
};

export const detail = async (req, res) => {
  try {
    if (!req.user) {
      return res.redirect("/auth/login");
    }

    const budget = await Budget.findOne({
      _id: req.params.id,
      userId: req.user.id,
    }).lean();

    if (!budget) {
      return res.status(404).send("Budget not found");
    }

    // Calculate spent amount for this budget period
    const spentResult = await Expense.aggregate([
      {
        $match: {
          userId: req.user.id,
          expense_date: {
            $gte: budget.start_date,
            $lte: budget.end_date,
          },
        },
      },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]);
    const spent_amount = spentResult.length > 0 ? spentResult[0].total : 0;
    budget.spent_amount = spent_amount;
    budget.remaining_amount = Math.max(budget.amount - spent_amount, 0);

    res.render("budgets/detail", {
      title: `${budget.name} | Expense Tracker`,
      pageTitle: "Budget Details",
      budget,
    });
  } catch (error) {
    console.error("Budget detail error:", error);
    res.status(500).send("Internal Server Error");
  }
};

export const editRender = async (req, res) => {
  try {
    if (!req.user) {
      return res.redirect("/auth/login");
    }

    const budget = await Budget.findOne({
      _id: req.params.id,
      userId: req.user.id,
    }).lean();

    if (!budget) {
      return res.status(404).send("Budget not found");
    }

    res.render("budgets/form", {
      title: "Edit Budget | Expense Tracker",
      pageTitle: "Edit Budget",
      budget,
    });
  } catch (error) {
    console.error("Budget edit render error:", error);
    res.status(500).send("Internal Server Error");
  }
};

export const update = async (req, res) => {
  try {
    if (!req.user) {
      return res.redirect("/auth/login");
    }

    const { name, amount, budget_type, start_date, end_date, notes } = req.body;

    const budget = await Budget.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      {
        name,
        amount: Number(amount),
        budget_type,
        start_date: new Date(start_date),
        end_date: new Date(end_date),
        notes: notes || "",
      },
      { returnDocument:"after" }
    );

    if (!budget) {
      return res.status(404).send("Budget not found");
    }

    res.redirect(`/user/budgets/${budget._id}`);
  } catch (error) {
    console.error("Budget update error:", error);
    res.status(500).send("Internal Server Error");
  }
};

export const deleteRender = async (req, res) => {
  try {
    if (!req.user) {
      return res.redirect("/auth/login");
    }

    const budget = await Budget.findOne({
      _id: req.params.id,
      userId: req.user.id,
    }).lean();

    if (!budget) {
      return res.status(404).send("Budget not found");
    }

    res.render("budgets/delete", {
      title: "Delete Budget | Expense Tracker",
      pageTitle: "Delete Budget",
      budget,
    });
  } catch (error) {
    console.error("Budget delete render error:", error);
    res.status(500).send("Internal Server Error");
  }
};

export const delete_budget = async (req, res) => {
  try {
    if (!req.user) {
      return res.redirect("/auth/login");
    }

    const budget = await Budget.findOneAndDelete({
      _id: req.params.id,
      userId: req.user.id,
    });

    if (!budget) {
      return res.status(404).send("Budget not found");
    }

    res.redirect("/user/budgets");
  } catch (error) {
    console.error("Budget delete error:", error);
    res.status(500).send("Internal Server Error");
  }
};
