import { ShieldAlert, ShieldCheck, Store, Truck, UserRound } from "lucide-react";

export const isUserSuspended = (user) =>
  Boolean(
    user?.suspended &&
      (user.suspended_permanent ||
        (user.suspended_until && new Date(user.suspended_until) > new Date()))
  );

const chipClass = "inline-flex items-center gap-1 rounded-ate-pill px-2 py-0.5 text-ate-2xs font-semibold";

const UserRoleChips = ({ user, className = "", summary = false }) => {
  if (!user) return null;

  const hasAdminRole = user.is_super_admin || user.businesses?.length > 0;
  const hasDriverRole = Boolean(user.driver);
  const chips = [];

  if (user.is_super_admin) {
    chips.push(
      <span key="super" className={`${chipClass} bg-ate-amber-bg text-ate-amber`}>
        <ShieldCheck size={12} /> Super admin
      </span>
    );
  } else {
    if (summary) {
      if (user.businesses?.length > 0) {
        chips.push(
          <span key="admin" className={`${chipClass} bg-ate-bg-badge text-ate-text-secondary`}>
            <Store size={12} /> Admin
          </span>
        );
      }
    } else {
      (user.businesses || []).forEach((business) => {
        chips.push(
          <span key={`business-${business.id}`} className={`${chipClass} bg-ate-bg-badge text-ate-text-secondary`}>
            <Store size={12} /> Admin de {business.name}
          </span>
        );
      });
    }

    if (hasDriverRole) {
      chips.push(
        <span
          key="driver"
          className={`${chipClass} ${
            user.driver.active ? "bg-ate-green/10 text-ate-green" : "bg-ate-bg-badge text-ate-text-hint"
          }`}
        >
          <Truck size={12} /> Repartidor {user.driver.active ? "activo" : "inactivo"}
        </span>
      );
    }

    if (user.driver_requested && !hasDriverRole) {
      chips.push(
        <span key="requested" className={`${chipClass} bg-ate-amber-bg text-ate-amber`}>
          <Truck size={12} /> Solicita ser repartidor
        </span>
      );
    }

    if (!summary && !hasAdminRole && !hasDriverRole) {
      chips.push(
        <span key="customer" className={`${chipClass} bg-ate-bg-badge text-ate-text-secondary`}>
          <UserRound size={12} /> Cliente
        </span>
      );
    }
  }

  if (isUserSuspended(user)) {
    chips.push(
      <span key="suspended" className={`${chipClass} bg-ate-red/10 text-ate-red`}>
        <ShieldAlert size={12} /> Suspendido
      </span>
    );
  }

  return <div className={`flex flex-wrap gap-1.5 ${className}`}>{chips}</div>;
};

export default UserRoleChips;
