
export const permissions = {
  owner: [
    "organization:manage",

    "members:manage",
    "members:read",

    "customers:read",
    "customers:create",
    "customers:update",
    "customers:delete",

    "leads:read",
    "leads:create",
    "leads:update",
    "leads:delete",
    "leads:convert",

    "deals:read",
    "deals:create",
    "deals:update",
    "deals:delete",

    "tasks:read",
    "tasks:create",
    "tasks:update",
    "tasks:update:own-status",
    "tasks:delete",
  ],

  admin: [
    "organization:manage",

    "members:read",
    "members:manage",

    "customers:read",
    "customers:create",
    "customers:update",
    "customers:delete",

    "leads:read",
    "leads:create",
    "leads:update",
    "leads:delete",
    "leads:convert",

    "deals:read",
    "deals:create",
    "deals:update",
    "deals:delete",

    "tasks:read",
    "tasks:create",
    "tasks:update",
    "tasks:update:own-status",
    "tasks:delete",
  ],

  manager: [
    "members:read",

    "customers:read",
    "customers:create",
    "customers:update",

    "leads:read",
    "leads:create",
    "leads:update",
    "leads:convert",

    "deals:read",
    "deals:create",
    "deals:update",

    "tasks:read",
    "tasks:create",
    "tasks:update",
    "tasks:update:own-status",
    "tasks:delete",
  ],

  salesperson: [
    "members:read",

    "customers:read",
    "customers:create",
    "customers:update",

    "leads:read",
    "leads:create",
    "leads:update",
    
    "deals:read",
    "deals:create",
    "deals:update",

    "tasks:read",
    "tasks:create",
    "tasks:update:own-status",
  ],
};
