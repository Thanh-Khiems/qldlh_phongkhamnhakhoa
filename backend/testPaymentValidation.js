const mongoose = require("mongoose");
const Payment = require("./models/Payment.js");

async function testValidation(name, data, expectedValid) {
  try {
    await new Payment(data).validate();
    console.log(`${name}: ${expectedValid ? "ĐẠT" : "KHÔNG ĐẠT"}`);
  } catch (error) {
    console.log(`${name}: ${!expectedValid ? "ĐẠT" : "KHÔNG ĐẠT"}`);
  }
}

const baseData = {
  appointmentId: new mongoose.Types.ObjectId(),
  amount: mongoose.Types.Decimal128.fromString("100000"),
};

async function runTests() {
  await testValidation(
    "Số tiền 100000",
    {
      ...baseData,
    },
    true,
  );

  await testValidation(
    "Số tiền bằng 0",
    {
      ...baseData,
      amount: mongoose.Types.Decimal128.fromString("0"),
    },
    true,
  );

  await testValidation(
    "Số tiền âm",
    {
      ...baseData,
      amount: mongoose.Types.Decimal128.fromString("-50000"),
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
    "Thiếu appointmentId",
    {
      amount: mongoose.Types.Decimal128.fromString("100000"),
    },
    false,
  );
}

runTests();
