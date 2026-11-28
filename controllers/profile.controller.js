import User from "../models/auth.model.js";


export const getProfile = async (req, res) => {

    const user = await User.findById(req.user.id)
        .select("-password")
        .lean();


    res.render("accounts/profile", {
        title: "Profile | Expense Tracker",
        user,
        success: null,
        error: null
    });

};

export const updateProfile = async (req, res) => {

    try {
        const user = await User.findByIdAndUpdate(req.user.id, req.body, {
            new: true,
            runValidators: true
        });
        res.redirect("/user/profile");
    } catch (error) {
        res.render("accounts/profile", {
            title: "Profile",
            user: req.user,
            success: null,
            error: error.message
        });
    }

};
