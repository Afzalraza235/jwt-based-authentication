import swaggerJsdoc from "swagger-jsdoc";
import { env } from "./env";

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Authentication API",
      version: "1.0.0",
      description: "Complete authentication system with JWT tokens, refresh token rotation, and role-based access control built with Express, TypeScript, and MongoDB",
      contact: {
        name: "API Support",
        email: "support@example.com",
      },
      license: {
        name: "ISC",
        url: "https://opensource.org/licenses/ISC",
      },
    },
    servers: [
      {
        url: `http://localhost:${env.PORT}`,
        description: "Development server",
      },
      {
        url: "https://api.production.com",
        description: "Production server",
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "Enter your access token",
        },
        cookieAuth: {
          type: "apiKey",
          in: "cookie",
          name: "refreshToken",
          description: "Refresh token stored in HTTP-only cookie",
        },
      },
      schemas: {
        User: {
          type: "object",
          properties: {
            _id: {
              type: "string",
              description: "User ID",
              example: "60d5ec49f1b2c8b1f8c4e1a1",
            },
            username: {
              type: "string",
              description: "Username (3-30 characters)",
              example: "johndoe",
              minLength: 3,
              maxLength: 30,
            },
            email: {
              type: "string",
              format: "email",
              description: "User email address",
              example: "john@example.com",
            },
            role: {
              type: "string",
              enum: ["user", "admin"],
              description: "User role",
              example: "user",
            },
            isEmailVerified: {
              type: "boolean",
              description: "Email verification status",
              example: false,
            },
            lastLogin: {
              type: "string",
              format: "date-time",
              description: "Last login timestamp",
              example: "2026-04-01T10:30:00.000Z",
            },
            createdAt: {
              type: "string",
              format: "date-time",
              description: "Account creation timestamp",
              example: "2026-03-15T08:20:00.000Z",
            },
            updatedAt: {
              type: "string",
              format: "date-time",
              description: "Last update timestamp",
              example: "2026-04-01T10:30:00.000Z",
            },
          },
        },
        Token: {
          type: "object",
          properties: {
            _id: {
              type: "string",
              description: "Token ID",
              example: "60d5ec49f1b2c8b1f8c4e1a2",
            },
            userId: {
              type: "string",
              description: "Associated user ID",
              example: "60d5ec49f1b2c8b1f8c4e1a1",
            },
            refreshToken: {
              type: "string",
              description: "JWT refresh token",
              example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
            },
            expiresAt: {
              type: "string",
              format: "date-time",
              description: "Token expiration date",
              example: "2026-04-08T10:30:00.000Z",
            },
            isRevoked: {
              type: "boolean",
              description: "Token revocation status",
              example: false,
            },
            createdAt: {
              type: "string",
              format: "date-time",
              description: "Token creation timestamp",
              example: "2026-04-01T10:30:00.000Z",
            },
          },
        },
        RegisterRequest: {
          type: "object",
          required: ["username", "email", "password"],
          properties: {
            username: {
              type: "string",
              description: "Unique username (3-30 characters)",
              example: "johndoe",
              minLength: 3,
              maxLength: 30,
            },
            email: {
              type: "string",
              format: "email",
              description: "Valid email address",
              example: "john@example.com",
            },
            password: {
              type: "string",
              description: "Password (minimum 6 characters)",
              example: "SecurePass123!",
              minLength: 6,
            },
          },
        },
        LoginRequest: {
          type: "object",
          required: ["email", "password"],
          properties: {
            email: {
              type: "string",
              format: "email",
              description: "User email address",
              example: "john@example.com",
            },
            password: {
              type: "string",
              description: "User password",
              example: "SecurePass123!",
            },
          },
        },
        ChangePasswordRequest: {
          type: "object",
          required: ["currentPassword", "newPassword"],
          properties: {
            currentPassword: {
              type: "string",
              description: "Current password",
              example: "OldPass123!",
            },
            newPassword: {
              type: "string",
              description: "New password (minimum 6 characters)",
              example: "NewSecurePass123!",
              minLength: 6,
            },
          },
        },
        AuthResponse: {
          type: "object",
          properties: {
            status: {
              type: "string",
              example: "success",
            },
              type: "object",
              properties: {
                user: {
                  $ref: "#/components/schemas/User",
                },
                accessToken: {
                  type: "string",
                  description: "JWT access token",
                  example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
              },
            },
          },
        },
        RefreshResponse: {
          type: "object",
          properties: {
            status: {
              type: "string",
              example: "success",
            },
              type: "object",
              properties: {
                accessToken: {
                  type: "string",
                  description: "New JWT access token",
                  example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
              },
            },
          },
        },
        SuccessResponse: {
          type: "object",
          properties: {
            status: {
              type: "string",
              example: "success",
            },
            message: {
              type: "string",
              example: "Operation completed successfully",
            },
          },
        },
        UserResponse: {
          type: "object",
          properties: {
            status: {
              type: "string",
              example: "success",
            },
              type: "object",
              properties: {
                user: {
                  $ref: "#/components/schemas/User",
              },
            },
          },
        },
        ErrorResponse: {
          type: "object",
          properties: {
            status: {
              type: "string",
              example: "error",
            },
            message: {
              type: "string",
              example: "Error message description",
            },
          },
        },
        ValidationErrorResponse: {
          type: "object",
          properties: {
            status: {
              type: "string",
              example: "fail",
            },
            errors: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  msg: {
                    type: "string",
                    example: "Invalid email format",
                  },
                  param: {
                    type: "string",
                    example: "email",
                  },
                  location: {
                    type: "string",
                    example: "body",
                  },
                },
              },
            },
          },
        },
      },
      responses: {
        UnauthorizedError: {
          description: "Authentication required or invalid token",
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/ErrorResponse",
              },
              example: {
                status: "error",
                message: "Authentication required",
              },
            },
          },
        },
        ForbiddenError: {
          description: "Insufficient permissions",
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/ErrorResponse",
              },
              example: {
                status: "error",
                message: "Access denied",
              },
            },
          },
        },
        NotFoundError: {
          description: "Resource not found",
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/ErrorResponse",
              },
              example: {
                status: "error",
                message: "Resource not found",
              },
            },
          },
        },
        ValidationError: {
          description: "Validation error",
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/ValidationErrorResponse",
              },
            },
          },
        },
        RateLimitError: {
          description: "Too many requests",
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/ErrorResponse",
              },
              example: {
                status: "fail",
                message: "Too many requests, please try again later.",
              },
            },
          },
        },
      },
    },
    tags: [
      {
        name: "Authentication",
        description: "User authentication and authorization endpoints",
      },
      {
        name: "User",
        description: "User profile and account management",
      },
      {
        name: "Health",
        description: "API health and status checks",
      },
    ],
  },
  apis: ["./src/routes/*.ts", "./src/controllers/*.ts"],
};

export const swaggerSpec = swaggerJsdoc(options);
