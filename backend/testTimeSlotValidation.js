const mongoose = require("mongoose");
const TimeSlot = require("./models/TimeSlot.js");

async function testValidation(name, data, expectedValid) {
  try {
    await new TimeSlot(data).validate();
    console.log(`${name}: ${expectedValid ? "ĐẠT" : "KHÔNG ĐẠT"}`);
  } catch (error) {
    console.log(`${name}: ${!expectedValid ? "ĐẠT" : "KHÔNG ĐẠT"}`);
  }
}

const baseData = {
  scheduleId: new mongoose.Types.ObjectId(),
  startTime: "08:00",
  endTime: "08:30",
  status: "AVAILABLE",
};

async function runTests() {
  await testValidation("Khung giờ hợp lệ", { ...baseData }, true);

  await testValidation(
    "Giờ bắt đầu 25:00",
    {
      ...baseData,
      startTime: "25:00",
    },
    false,
  );

  await testValidation(
    "Giờ kết thúc 08:70",
    {
      ...baseData,
      endTime: "08:70",
    },
    false,
  );

  await testValidation(
    "Giờ kết thúc nhỏ hơn giờ bắt đầu",
    {
      ...baseData,
      startTime: "09:00",
      endTime: "08:30",
    },
    false,
  );

  await testValidation(
    "Hai giờ bằng nhau",
    {
      ...baseData,
      startTime: "08:00",
      endTime: "08:00",
    },
    false,
  );

  await testValidation(
    "Trạng thái không hợp lệ",
    {
      ...baseData,
      status: "CANCELLED",
    },
    false,
  );
}

runTests();
