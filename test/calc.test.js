const { add, multiply, isEven } = require("../src/calc");

test("adds two numbers", () => {
  expect(add(2, 3)).toBe(5);
});

test("multiplies two numbers", () => {
  expect(multiply(4, 5)).toBe(20);
});

test("detects even numbers", () => {
  expect(isEven(10)).toBe(true);
  expect(isEven(7)).toBe(false);
});
