import * as yup from "yup";
const required = (label) =>
  yup
    .string()
    .trim()
    .required(label + " is required");
export const loginSchema = yup.object({
  email: required("Email").email("Enter a valid email").max(255),
  password: yup
    .string()
    .required("Password is required")
    .test(
      "bytes",
      "Password cannot exceed 72 UTF-8 bytes",
      (value) => new TextEncoder().encode(value).length <= 72,
    ),
});
export const registerSchema = loginSchema.shape({
  firstName: required("First name").max(100),
  lastName: required("Last name").max(100),
  mobileNumber: required("Mobile number").matches(
    /^[0-9]{10,15}$/,
    "Enter 10 to 15 digits",
  ),
  password: loginSchema.fields.password.min(8, "Use at least 8 characters"),
  confirmPassword: yup
    .string()
    .required("Confirm your password")
    .oneOf([yup.ref("password")], "Passwords do not match"),
});
