
import "dotenv/config";

import { Agent, run, tool } from "@openai/agents";
import { z } from "zod";

// 1. Structured output schema
const supportResponse = z.object({
  message: z.string(),
  needsHumanSupport: z.boolean(),
});

// 2. Dummy order database
const orders: Record<
  string,
  {
    status: string;
    estimatedDelivery: string;
  }
> = {
  "ORD-101": {
    status: "Shipped",
    estimatedDelivery: "Tomorrow",
  },
  "ORD-102": {
    status: "Processing",
    estimatedDelivery: "December 25, 2026",
  },
  "ORD-103": {
    status: "Delivered",
    estimatedDelivery: "Already delivered",
  },
  "ORD-104": {
    status: "Cancelled",
    estimatedDelivery: "Not applicable",
  },
  "ORD-105": {
    status: "Out for delivery",
    estimatedDelivery: "Today",
  },
  "ORD-106": {
    status: "Shipped",
    estimatedDelivery: "December 24, 2026",
  },
};

// 3. Check API key
const apiKey = process.env.OPENAI_API_KEY?.trim();

if (!apiKey) {
  console.error("OPENAI_API_KEY is missing");
  process.exit(1);
}

process.env.OPENAI_API_KEY = apiKey;

// 4. Order lookup tool
const checkOrderStatus = tool({
  name: "check_order_status",

  description:
    "Check the current status and estimated delivery date of a customer order using its order ID.",

  parameters: z.object({
    orderId: z
      .string()
      .describe("The customer's order ID, for example ORD-101"),
  }),

  execute: async ({ orderId }) => {
    const order = orders[orderId.toUpperCase()];

    if (!order) {
      return {
        found: false,
        message: `No order found with ID ${orderId}. Please check your order ID.`,
      };
    }

    return {
      found: true,
      orderId: orderId.toUpperCase(),
      status: order.status,
      estimatedDelivery: order.estimatedDelivery,
    };
  },
});

// 5. Create Customer Support Agent
const customerSupportAgent = new Agent({
  name: "Customer Support Agent",

  instructions: `
    You are a helpful customer support agent.

    Your responsibilities:

    1. Answer customer questions clearly and politely.
    2. If a customer asks about an order, ask for their order ID
       if they have not provided one.
    3. Use the check_order_status tool to retrieve order information.
    4. Never guess or invent order information.
    5. If an order is not found, politely ask the customer to
       verify their order ID.
    6. If the customer reports a serious problem, refund request,
       payment issue, or asks for a human agent, set
       needsHumanSupport to true.
    7. Otherwise, set needsHumanSupport to false.
    8. Keep responses simple and friendly.

    Always return the response using the required structured format.
  `,

  model: "gpt-4o-mini",

  tools: [checkOrderStatus],

  outputType: supportResponse,
});

// 6. Run the agent
const result = await run(
  customerSupportAgent,
  "Hi, I need help with my order. My order ID is ORD-101."
);

// 7. Display final response
console.log("\nCustomer Support Response:\n");
console.log(result.finalOutput);
