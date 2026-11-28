import Expense from "../models/expense.model.js";

export const list = async (req, res) => {
  try {
    if (!req.user) {
      return res.redirect("/auth/login");
    }

    const userId = req.user.id;
    const { search, filter, from_date, to_date } = req.query;

    let query = { userId };

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: "i" } },
        { category: { $regex: search, $options: "i" } },
      ];
    }

    const now = new Date();

    if (filter === "today") {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const end = new Date(start.getTime() + 86400000);
      query.expense_date = { $gte: start, $lt: end };
    } else if (filter === "this_week") {
      const start = new Date(now);
      start.setDate(now.getDate() - now.getDay());
      start.setHours(0, 0, 0, 0);
      query.expense_date = { $gte: start };
    } else if (filter === "this_month") {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      query.expense_date = { $gte: start };
    } else if (filter === "this_year") {
      const start = new Date(now.getFullYear(), 0, 1);
      query.expense_date = { $gte: start };
    }

    if (from_date || to_date) {
      const dateFilter = {};
      if (from_date) dateFilter.$gte = new Date(from_date);
      if (to_date) {
        const end = new Date(to_date);
        end.setDate(end.getDate() + 1);
        dateFilter.$lt = end;
      }
      query.expense_date = { ...query.expense_date, ...dateFilter };
    }

    const expenses = await Expense.find(query)
      .sort({ expense_date: -1 })
      .lean();

    res.render("expenses/list", {
      title: "Expenses | Expense Tracker",
      pageTitle: "Expenses",
      expenses,
      search: search || "",
      filter: filter || "",
      from_date: from_date || "",
      to_date: to_date || "",
    });
  } catch (error) {
    console.error("Expense list error:", error);
    res.status(500).send("Internal Server Error");
  }
};

export const createRender = async (req, res) => {
  if (!req.user) {
    return res.redirect("/auth/login");
  }

  res.render("expenses/form", {
    title: "Add Expense | Expense Tracker",
    pageTitle: "Add Expense",
    expense: null,
  });
};

export const create = async (req, res) => {
  try {
    if (!req.user) {
      return res.redirect("/auth/login");
    }

    const userId = req.user.id;
    const { title, amount, category, payment_method, expense_date, description } = req.body;

    if (!title || !amount || !category) {
      return res.status(400).json({ error: "Title, amount, and category are required" });
    }

    await Expense.create({
      userId,
      title,
      amount: Number(amount),
      category,
      payment_method: payment_method || "Cash",
      description: description || "",
      expense_date: expense_date || new Date(),
    });

    res.redirect("/user/expenses");
  } catch (error) {
    console.error("Expense create error:", error);
    res.status(500).send("Internal Server Error");
  }
};

export const detail = async (req, res) => {
  try {
    if (!req.user) {
      return res.redirect("/auth/login");
    }

    const expense = await Expense.findOne({
      _id: req.params.id,
      userId: req.user.id,
    }).lean();

    if (!expense) {
      return res.status(404).send("Expense not found");
    }

    res.render("expenses/detail", {
      title: `${expense.title} | Expense Tracker`,
      pageTitle: "Expense Details",
      expense,
    });
  } catch (error) {
    console.error("Expense detail error:", error);
    res.status(500).send("Internal Server Error");
  }
};

export const editRender = async (req, res) => {
  try {
    if (!req.user) {
      return res.redirect("/auth/login");
    }

    const expense = await Expense.findOne({
      _id: req.params.id,
      userId: req.user.id,
    }).lean();

    if (!expense) {
      return res.status(404).send("Expense not found");
    }

    res.render("expenses/form", {
      title: "Edit Expense | Expense Tracker",
      pageTitle: "Edit Expense",
      expense,
    });
  } catch (error) {
    console.error("Expense edit render error:", error);
    res.status(500).send("Internal Server Error");
  }
};

export const update = async (req, res) => {
  try {
    if (!req.user) {
      return res.redirect("/auth/login");
    }

    const { title, amount, category, payment_method, expense_date, description } = req.body;

    const expense = await Expense.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      {
        title,
        amount: Number(amount),
        category,
        payment_method: payment_method || "Cash",
        description: description || "",
        expense_date: expense_date || new Date(),
      },
      { returnDocument: "after" }
    );

    if (!expense) {
      return res.status(404).send("Expense not found");
    }

    res.redirect(`/user/expenses/${expense._id}`);
  } catch (error) {
    console.error("Expense update error:", error);
    res.status(500).send("Internal Server Error");
  }
};

export const deleteRender = async (req, res) => {
  try {
    if (!req.user) {
      return res.redirect("/auth/login");
    }

    const expense = await Expense.findOne({
      _id: req.params.id,
      userId: req.user.id,
    }).lean();

    if (!expense) {
      return res.status(404).send("Expense not found");
    }

    res.render("expenses/delete", {
      title: "Delete Expense | Expense Tracker",
      pageTitle: "Delete Expense",
      expense,
    });
  } catch (error) {
    console.error("Expense delete render error:", error);
    res.status(500).send("Internal Server Error");
  }
};

export const delete_expense = async (req, res) => {
  try {
    if (!req.user) {
      return res.redirect("/auth/login");
    }

    const expense = await Expense.findOneAndDelete({
      _id: req.params.id,
      userId: req.user.id,
    });

    if (!expense) {
      return res.status(404).send("Expense not found");
    }

    res.redirect("/user/expenses");
  } catch (error) {
    console.error("Expense delete error:", error);
    res.status(500).send("Internal Server Error");
  }
};

