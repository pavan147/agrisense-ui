import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import {
  Alert,
  Button,
  CircularProgress,
  IconButton,
  InputAdornment,
  TextField,
} from "@mui/material";
import Visibility from "@mui/icons-material/VisibilityOutlined";
import Hidden from "@mui/icons-material/VisibilityOffOutlined";
import Arrow from "@mui/icons-material/ArrowForward";
import { toast } from "react-toastify";
import { useAuth } from "./useAuth";
import { loginSchema, registerSchema } from "./schema";
import { errorMessage } from "../../api/client";
import Brand from "../../components/Brand";

const fields = [
  ["firstName", "First name", "given-name"],
  ["lastName", "Last name", "family-name"],
  ["email", "Email address", "email", "email"],
  ["mobileNumber", "Mobile number", "tel", "tel"],
  ["password", "Password", "new-password", "password"],
  ["confirmPassword", "Confirm password", "new-password", "password"],
];
function Field({ field, form, signup }) {
  const [name, label, complete, type = "text"] = field;
  const [visible, setVisible] = useState(false);
  const { ref, ...input } = form.register(name);
  const error = form.formState.errors[name];
  const toggle = type === "password" && (
    <InputAdornment position="end">
      <IconButton
        edge="end"
        aria-label={(visible ? "Hide " : "Show ") + label.toLowerCase()}
        onClick={() => setVisible(!visible)}
      >
        {visible ? <Hidden /> : <Visibility />}
      </IconButton>
    </InputAdornment>
  );
  return (
    <div className={name.endsWith("Name") ? "half" : ""}>
      <label htmlFor={name}>{label}</label>
      <TextField
        {...input}
        inputRef={ref}
        id={name}
        required
        fullWidth
        type={visible ? "text" : type}
        autoComplete={
          !signup && type === "password" ? "current-password" : complete
        }
        placeholder={
          signup && name === "password"
            ? "At least 8 characters"
            : "Enter " + label.toLowerCase()
        }
        slotProps={{ input: { endAdornment: toggle } }}
        error={!!error}
        helperText={error?.message}
      />
    </div>
  );
}

export default function AuthPage({ signup = false }) {
  const auth = useAuth();
  const navigate = useNavigate();

  const schema = signup ? registerSchema : loginSchema;
  const form = useForm({ resolver: yupResolver(schema) });
  const { errors, isSubmitting } = form.formState;
  async function submit(data) {
    try {
      if (signup) {
        await auth.register(data);
        toast.success("Registration successful. Please log in.");
        navigate("/login", { replace: true });
      } else {
        await auth.login(data);
        toast.success("Login successful");
      }
    } catch (error) {
      const status = error.response?.status;
      if (status === 401 && !error.config?.public) return;
      if (status === 409 && signup)
        return form.setError("email", { message: errorMessage(error) });
      let mapped = false;
      if (status === 400) {
        for (const [name, message] of Object.entries(
          error.response.data?.fieldErrors || {},
        )) {
          if (
            Object.hasOwn(schema.fields, name) &&
            typeof message === "string"
          ) {
            form.setError(name, { message });
            mapped = true;
          }
        }
      }
      if (!mapped) form.setError("root", { message: errorMessage(error) });
    }
  }
  return (
    <main className="auth">
      <section className="landscape">
        <Brand />
        <div>
          <strong>
            Smarter farming.
            <br />
            Stronger harvests.
          </strong>
          <p>Your farm, all in one place.</p>
        </div>
      </section>
      <section className="panel">
        <Brand />
        <form onSubmit={form.handleSubmit(submit)} noValidate>
          <h1>{signup ? "Create your account" : "Welcome back"}</h1>
          <p>
            {signup
              ? "Get started with AgriSense."
              : "Log in to your AgriSense account."}
          </p>
          {errors.root && <Alert severity="error">{errors.root.message}</Alert>}
          <div className="fields">
            {fields
              .filter(([name]) => Object.hasOwn(schema.fields, name))
              .map((field) => (
                <Field key={field[0]} {...{ field, form, signup }} />
              ))}
          </div>
          <Button
            type="submit"
            fullWidth
            variant="contained"
            disabled={isSubmitting}
            endIcon={isSubmitting ? <CircularProgress size={18} /> : <Arrow />}
          >
            {signup ? "Create account" : "Log in"}
          </Button>
          <footer>
            {signup ? "Already have an account?" : "New to AgriSense?"}{" "}
            <Link to={signup ? "/login" : "/register"}>
              {signup ? "Log in" : "Create an account"}
            </Link>
          </footer>
        </form>
      </section>
    </main>
  );
}
