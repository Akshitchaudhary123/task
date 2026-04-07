const authService = require("../business/authService");
const { sendSuccess } = require("../utils/response");

const register = async (req, res, next) => {
  try {
    const { user, tokens } = await authService.register(req.body, req.ip);
    return sendSuccess(res, { user, tokens }, "Registration successful", 201);
  } catch (err) {
    next(err);
  }
};

const login = async (req, res, next) => {
  try {
    const { user, tokens } = await authService.login(req.body, req.ip);
    return sendSuccess(res, { user, tokens }, "Login successful");
  } catch (err) {
    next(err);
  }
};

const refreshToken = async (req, res, next) => {
  try {
    const tokens = await authService.refreshTokens(req.body.refreshToken);
    return sendSuccess(res, { tokens }, "Tokens refreshed");
  } catch (err) {
    next(err);
  }
};

const logout = async (req, res, next) => {
  try {
    await authService.logout(req.user._id, req.body.refreshToken, req.ip);
    return sendSuccess(res, null, "Logged out successfully");
  } catch (err) {
    next(err);
  }
};

const logoutAll = async (req, res, next) => {
  try {
    await authService.logoutAll(req.user._id, req.ip);
    return sendSuccess(res, null, "Logged out from all devices");
  } catch (err) {
    next(err);
  }
};

const getProfile = async (req, res, next) => {
  try {
    const user = await authService.getProfile(req.user._id);
    return sendSuccess(res, { user });
  } catch (err) {
    next(err);
  }
};

const updateProfile = async (req, res, next) => {
  try {
    const user = await authService.updateProfile(req.user._id, req.body);
    return sendSuccess(res, { user }, "Profile updated");
  } catch (err) {
    next(err);
  }
};

const changePassword = async (req, res, next) => {
  try {
    const result = await authService.changePassword(req.user._id, req.body);
    return sendSuccess(res, null, result.message);
  } catch (err) {
    next(err);
  }
};

module.exports = { register, login, refreshToken, logout, logoutAll, getProfile, updateProfile, changePassword };
