const User = require("../models/User");
const AppError = require("../utils/AppError");
const { generateTokenPair, verifyRefreshToken } = require("../utils/tokenHelper");
const { logActivity } = require("../jobs/activityQueue");

const register = async ({ name, email, password }, ipAddress) => {
  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError("Email already registered", 409);
  }

  const user = await User.create({ name, email, password });

  await logActivity({
    action: "user.registered",
    actor: user._id,
    metadata: { email },
    ipAddress,
  });

  const tokens = generateTokenPair({ id: user._id, email: user.email });

  const userWithTokens = await User.findById(user._id).select("+refreshTokens");
  await userWithTokens.addRefreshToken(tokens.refreshToken);

  return { user, tokens };
};

const login = async ({ email, password }, ipAddress) => {
  const user = await User.findOne({ email }).select("+password +refreshTokens");
  if (!user || !user.isActive) {
    throw new AppError("Invalid credentials", 401);
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new AppError("Invalid credentials", 401);
  }

  user.lastLoginAt = new Date();
  await user.save();

  const tokens = generateTokenPair({ id: user._id, email: user.email });
  await user.addRefreshToken(tokens.refreshToken);

  await logActivity({
    action: "user.login",
    actor: user._id,
    ipAddress,
  });

  const safeUser = await User.findById(user._id);
  return { user: safeUser, tokens };
};

const refreshTokens = async (refreshToken) => {
  const decoded = verifyRefreshToken(refreshToken);

  const user = await User.findById(decoded.id).select("+refreshTokens");
  if (!user || !user.isActive) {
    throw new AppError("User not found", 401);
  }

  if (!user.refreshTokens.includes(refreshToken)) {
    await user.clearAllRefreshTokens();
    throw new AppError("Refresh token reuse detected, please login again", 401);
  }

  await user.removeRefreshToken(refreshToken);

  const tokens = generateTokenPair({ id: user._id, email: user.email });
  await user.addRefreshToken(tokens.refreshToken);

  return tokens;
};

const logout = async (userId, refreshToken, ipAddress) => {
  const user = await User.findById(userId).select("+refreshTokens");
  if (user && refreshToken) {
    await user.removeRefreshToken(refreshToken);
  }

  await logActivity({
    action: "user.logout",
    actor: userId,
    ipAddress,
  });
};

const logoutAll = async (userId, ipAddress) => {
  const user = await User.findById(userId).select("+refreshTokens");
  if (user) {
    await user.clearAllRefreshTokens();
  }

  await logActivity({
    action: "user.logout",
    actor: userId,
    metadata: { allDevices: true },
    ipAddress,
  });
};

const getProfile = async (userId) => {
  const user = await User.findById(userId);
  if (!user) throw new AppError("User not found", 404);
  return user;
};

const updateProfile = async (userId, updates) => {
  const allowedFields = ["name"];
  const filteredUpdates = {};
  allowedFields.forEach((field) => {
    if (updates[field] !== undefined) filteredUpdates[field] = updates[field];
  });

  const user = await User.findByIdAndUpdate(userId, filteredUpdates, { new: true, runValidators: true });
  if (!user) throw new AppError("User not found", 404);
  return user;
};

const changePassword = async (userId, { currentPassword, newPassword }) => {
  const user = await User.findById(userId).select("+password +refreshTokens");
  if (!user) throw new AppError("User not found", 404);

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) throw new AppError("Current password is incorrect", 400);

  user.password = newPassword;
  await user.clearAllRefreshTokens();

  return { message: "Password updated, please login again" };
};

module.exports = { register, login, refreshTokens, logout, logoutAll, getProfile, updateProfile, changePassword };
