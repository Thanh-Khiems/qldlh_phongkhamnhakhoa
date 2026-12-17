const mongoose = require("mongoose");
const Appointment = require("./models/Appointment.js");

async function testValidation(name, data, expectedValid) {
  try {
    await new Appointment(data).validate();
    console.log(`${name}: ${expectedValid ? "ĐẠT" : "KHÔNG ĐẠT"}`);
  } catch (error) {
    console.log(`${name}: ${!expectedValid ? "ĐẠT" : "KHÔNG ĐẠT"}`);
  }
}

const baseData = {
  patientId: new mongoose.Types.ObjectId(),
  serviceId: new mongoose.Types.ObjectId(),
  timeSlotId: new mongoose.Types.ObjectId(),
  appointmentDate: new Date("2026-12-20"),
  depositAmount: mongoose.Types.Decimal128.fromString("100000"),
};

async function runTests() {
  await testValidation(
    "Tiền cọc 100000",
    {
      ...baseData,
    },
    true,
  );

  await testValidation(
    "Tiền cọc bằng 0",
    {
      ...baseData,
      depositAmount: mongoose.Types.Decimal128.fromString("0"),
    },
    true,
  );

  await testValidation(
    "Tiền cọc âm",
    {
      ...baseData,
      depositAmount: mongoose.Types.Decimal128.fromString("-50000"),
    },
    false,
  );

  await testValidation(
    "Status không hợp lệ",
    {
      ...baseData,
      status: "WAITING",
    },
    false,
  );

  await testValidation(
    "RefundStatus không hợp lệ",
    {
      ...baseData,
      refundStatus: "SUCCESS",
    },
    false,
  );
}

runTests();
