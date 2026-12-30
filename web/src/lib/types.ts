export type Role = "student" | "staff";

export type Slot = {
  id: string;
  doctorName: string;
  location: string;
  startTime: string;
  endTime: string;
  available: boolean;
};

export type SlotPage = {
  data: Slot[];
  meta: { page: number; limit: number; total: number; totalPages: number };
};

export type BookingStatus = "pending" | "confirmed" | "completed" | "cancelled";

export type Booking = {
  id: string;
  slotId: string;
  status: BookingStatus;
  createdAt: string;
  doctorName: string;
  location: string;
  startTime: string;
  endTime: string;
  studentName?: string;
};
