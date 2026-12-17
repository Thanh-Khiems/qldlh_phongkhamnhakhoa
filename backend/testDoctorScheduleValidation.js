const mongoose = require("mongoose");
const DoctorSchedule = require("./models/DoctorSchedule.js");

async function testValidation(name, data, expectedValid) {
  try {
    await new DoctorSchedule(data).validate();

    console.log(`${name}: ${expectedValid ? "ĐẠT" : "KHÔNG ĐẠT"}`);
  } catch (error) {
    console.log(`${name}: ${!expectedValid ? "ĐẠT" : "KHÔNG ĐẠT"}`);
  }
}

const baseData = {
  doctorId: new mongoose.Types.ObjectId(),
  workDate: new Date("2026-12-20"),
  shift: "MORNING",
  startTime: "08:00",
  endTime: "11:00",
};

async function runTests() {
  await testValidation(
    "Giờ 08:00 - 11:00",
    {
      ...baseData,
    },
    true,
  );

  await testValidation(
    "Giờ bắt đầu 25:00",
    {
      ...baseData,
      startTime: "25:00",
    },
    false,
  );

  await testValidation(
    "Giờ kết thúc 11:70",
    {
      ...baseData,
      endTime: "11:70",
    },
    false,
  );

  await testValidation(
    "Giờ kết thúc nhỏ hơn giờ bắt đầu",
    {
      ...baseData,
      startTime: "10:00",
      endTime: "09:00",
    },
    false,
  );

  await testValidation(
    "Giờ bắt đầu và kết thúc bằng nhau",
    {
      ...baseData,
      startTime: "08:00",
      endTime: "08:00",
    },
    false,
  );
}

runTests();
