const mongoose = require("mongoose");
const Service = require("./models/Service.js");

async function testValidation(name, data, expectedValid) {
  try {
    await new Service(data).validate();

    console.log(`${name}: ${expectedValid ? "ĐẠT" : "KHÔNG ĐẠT"}`);
  } catch (error) {
    console.log(`${name}: ${!expectedValid ? "ĐẠT" : "KHÔNG ĐẠT"}`);
    console.log(error.message);
  }
}

async function runTests() {
  // Giá dịch vụ hợp lệ
  await testValidation(
    "Giá 100000",
    {
      serviceName: "Dịch vụ kiểm tra",
      price: mongoose.Types.Decimal128.fromString("100000"),
      duration: 30,
    },
    true,
  );

  // Giá dịch vụ bằng 0
  await testValidation(
    "Giá 0",
    {
      serviceName: "Dịch vụ kiểm tra",
      price: mongoose.Types.Decimal128.fromString("0"),
      duration: 30,
    },
    true,
  );

  // Giá dịch vụ âm
  await testValidation(
    "Giá -50000",
    {
      serviceName: "Dịch vụ kiểm tra",
      price: mongoose.Types.Decimal128.fromString("-50000"),
      duration: 30,
    },
    false,
  );

  // Thời lượng bằng 0
  await testValidation(
    "Thời lượng 0",
    {
      serviceName: "Dịch vụ kiểm tra",
      price: mongoose.Types.Decimal128.fromString("100000"),
      duration: 0,
    },
    false,
  );

  // Thời lượng thập phân
  await testValidation(
    "Thời lượng 30.5",
    {
      serviceName: "Dịch vụ kiểm tra",
      price: mongoose.Types.Decimal128.fromString("100000"),
      duration: 30.5,
    },
    false,
  );
}

runTests();
