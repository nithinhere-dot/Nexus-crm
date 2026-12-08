
import { permissions } from "../config/permissions.js";

const requirePermission = (permission) => {
  return (req, res, next) => {
    // The organization middleware should populate req.membership.
    const role = req.membership?.role;

    if (!role) {
      return res.status(403).json({
        status: "error",
        message: "Organization membership is required",
      });
    }

    // Get the permissions assigned to this role.
    const rolePermissions = permissions[role] ?? [];

    // Check whether the role has the required permission.
    if (!rolePermissions.includes(permission)) {
      return res.status(403).json({
        status: "error",
        message: "You do not have permission to perform this action",
      });
    }

    next();
  };
};

export default requirePermission;
