import orderRepo from "../repositories/orderRepository.js";
import businessRepo from "../repositories/businessRepository.js";
import userRepo from "../repositories/userRepository.js";
import couponRepo from "../repositories/couponRepository.js";
import { serializeOrderSummary } from "./orderEvents.js";

const ACTIVE_STATUSES = ["pending", "accepted", "at_store", "on_the_way", "arrived"];

async function getDashboard(db) {
  const [
    activeOrders,
    pendingOrders,
    businessCounts,
    pendingBusinesses,
    userCounts,
    recentUsers,
    driverRequests,
    activeCoupons,
    recentOrders,
  ] = await Promise.all([
    orderRepo.countForSuper(db, { statuses: ACTIVE_STATUSES }),
    orderRepo.countForSuper(db, { statuses: ["pending"] }),
    businessRepo.dashboardSummary(db),
    businessRepo.findPendingForDashboard(db, 5),
    userRepo.dashboardSummary(db),
    userRepo.listRecent(db, 5),
    userRepo.listDriverRequests(db, 5),
    couponRepo.countActive(db),
    orderRepo.findForSuper(db, { statuses: ACTIVE_STATUSES, limit: 6 }),
  ]);

  return {
    counts: {
      active_orders: activeOrders,
      pending_orders: pendingOrders,
      pending_businesses: businessCounts.pending_businesses,
      driver_requests: userCounts.driver_requests,
      total_users: userCounts.total_users,
      total_businesses: businessCounts.total_businesses,
      active_businesses: businessCounts.active_businesses,
      active_coupons: activeCoupons,
    },
    active_orders: recentOrders.map(serializeOrderSummary),
    pending_businesses: pendingBusinesses,
    recent_users: recentUsers,
    driver_requests: driverRequests,
  };
}

export default { getDashboard };
export { getDashboard };
