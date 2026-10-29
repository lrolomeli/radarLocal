import { atStoreBatch } from "./driverBatchService.js";
import { expireDriverOffers, expireStalledOrders } from "./driverExpiryService.js";
import {
  getProfile,
  setAvailability,
  setZone,
} from "./driverProfileService.js";
import {
  listAvailable,
  listRequests,
  notifyDriverSelected,
} from "./driverRequestService.js";
import {
  acceptOrder,
  arrived,
  atStore,
  deliverOrder,
  history,
  listActive,
  onTheWay,
  rejectOrder,
  releaseOrder,
  unfulfillOrder,
} from "./driverDeliveryService.js";
import {
  awardDeliveryPoints,
  awardLevelPoints,
  penalizeLevelPoints,
  setDriverLevel,
} from "./driverLevelService.js";
import driverRatingService from "./driverRatingService.js";

export {
  getProfile,
  listRequests,
  listAvailable,
  listActive,
  history,
  setAvailability,
  setZone,
  acceptOrder,
  releaseOrder,
  rejectOrder,
  expireDriverOffers,
  expireStalledOrders,
  atStore,
  atStoreBatch,
  onTheWay,
  arrived,
  deliverOrder,
  unfulfillOrder,
  awardDeliveryPoints,
  awardLevelPoints,
  penalizeLevelPoints,
  setDriverLevel,
  driverRatingService,
  notifyDriverSelected,
};
export default {
  getProfile,
  listRequests,
  listAvailable,
  listActive,
  history,
  setAvailability,
  setZone,
  acceptOrder,
  releaseOrder,
  rejectOrder,
  expireDriverOffers,
  expireStalledOrders,
  atStore,
  atStoreBatch,
  onTheWay,
  arrived,
  deliverOrder,
  unfulfillOrder,
  awardDeliveryPoints,
  awardLevelPoints,
  penalizeLevelPoints,
  setDriverLevel,
  driverRatingService,
  notifyDriverSelected,
};
