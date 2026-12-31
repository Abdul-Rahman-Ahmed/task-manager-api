export default function createUsersController(service) {
  async function registerUser(req, res, next) {
    try {
      const { email, password } = req.body;
      const createdUser = await service.registerUserService(email, password);
      res.status(201).json(createdUser);
    } catch (err) {
      next(err);
    }
  }

  async function loginUser(req, res, next) {
    try {
      const { email, password } = req.body;
      const login = await service.loginUserService(email, password);
      res.status(200).json(login);
    } catch (err) {
      next(err);
    }
  }

  async function refreshToken(req, res, next) {
    try {
      const result = await service.refreshUserTokenService(
        req.body.refreshToken,
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  }

  async function logout(req, res, next) {
    try {
      await service.logoutService(req.body.refreshToken);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }

  async function logoutAllSessions(req, res, next) {
    try {
      await service.logoutAllSessionsService(req.user.id);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }
  return {
    registerUser,
    loginUser,
    refreshToken,
    logout,
    logoutAllSessions,
  };
}
