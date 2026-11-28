import User from "../models/auth.model.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

export const registerRender = (req, res) => {
  if (req.user) {
    return res.redirect("/auth/dashboard");
  }
  res.render("register", {
    title: "Register",
    pageTitle: "Create Account",
  });
};

export const register = async (req, res) => {
  try {
    const { username, email, password, confirmPassword } = req.body;
    if (!username || !email || !password || !confirmPassword) {
      return res.status(400).json({ error: "Please provide all required fields" });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ error: "Passwords do not match" });
    }

    const existingUser = await User.findOne({ username });
    if (existingUser) {
      return res.status(400).json({ error: "Username already taken." });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = await User.create({
      username,
      email,
      password: hashedPassword,
    });

    // Generate JWT token
    const token = jwt.sign({ id: newUser._id, username:newUser.username }, process.env.JWT_SECRET, {
      expiresIn: "30d",
    });

    // Set cookie with token
    res.cookie("jwt", token, {
      httpOnly: true,
      maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
      sameSite: "strict",
    });

    // Redirect to dashboard with success message
    res.redirect("/auth/dashboard?register=success");
  } catch (error) {
    console.log(`Error in register:`, error);
    return res.status(500).json({ error: "Internal Server Error" });
  }
};

export const loginRender = (req, res) => {
  if (req.user) {
    return res.redirect("/auth/dashboard");
  }
  res.render("login", {
        title: "Login | Expense Tracker",
        pageTitle: "Login"
    });
  }

export const login = async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: "Please provide username and password" });
    }

    const user = await User.findOne({ username });
    if (!user) {
      return res.status(400).json({ error: "Invalid username or password" });
      res.redirect("/auth/login")
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(400).json({ error: "Invalid username or password" });
  
    }

    const payload = {
      id: user._id,
      username: user.username,
    };

    // Generate JWT token
    const token = jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: "30d",
    });

    // Set cookie with token
    res.cookie("jwt", token, {
      httpOnly: true,
      maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
      sameSite: "strict",
    });

    // Redirect to dashboard with success message
    res.redirect("/auth/dashboard?login=success");
    console.log(user._id)
  } catch (error) { 
    console.log(`Error in login:`, error);
    return res.status(500).json({ error: "Internal Server Error" });
  }
};

export const logout = (req, res) => {
  res.clearCookie("jwt");
  res.redirect("/auth/login?logout=success");
};




export const getChangePassword = (req, res) => {

    res.render("accounts/password", {
        title: "Change Password",
        pageTitle: "Change Password",
        success: req.query.success,
        error: req.query.error
    });

};

export const changePassword = async (req, res) => {

    try {

        const { oldPassword, newPassword, confirmPassword } = req.body;

        if (newPassword !== confirmPassword) {

            return res.redirect("/auth/change-password?error=New passwords do not match");

        }

        const user = await User.findById(req.user.id);

        const match = await bcrypt.compare(oldPassword, user.password);

        if (!match) {

            return res.redirect("/auth/change-password?error=Current password is incorrect");

        }

        user.password = await bcrypt.hash(newPassword, 10);

        await user.save();

        return res.redirect("/user/profile?success=Password changed successfully");

    } catch (err) {

        console.log(err);

        return res.redirect("/auth/change-password?error=Something went wrong");

    } 

};


