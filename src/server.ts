
import "dotenv/config";

import { Agent, MemorySession, run, tool } from "@openai/agents";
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
const getOrderStatus = tool({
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
// const customerSupportAgent = new Agent({
//   name: "Customer Support Agent",

//   instructions: `
//     You are a helpful customer support agent.

//     Your responsibilities:

//     1. Answer customer questions clearly and politely.
//     2. If a customer asks about an order, ask for their order ID
//        if they have not provided one.
//     3. Use the check_order_status tool to retrieve order information.
//     4. Never guess or invent order information.
//     5. If an order is not found, politely ask the customer to
//        verify their order ID.
//     6. If the customer reports a serious problem, refund request,
//        payment issue, or asks for a human agent, set
//        needsHumanSupport to true.
//     7. Otherwise, set needsHumanSupport to false.
//     8. Keep responses simple and friendly.

//     Always return the response using the required structured format.
//   `,

//   model: "gpt-4o-mini",

//   tools: [getOrderStatus],

//   outputType: supportResponse,
// });

// // 6. Run the agent
// const result = await run(
//   customerSupportAgent,
//   "Hi, I need help with my order. My order ID is ORD-101."
// );

// // 7. Display final response
// console.log("\nCustomer Support Response:\n");
// console.log(result.finalOutput);

// 6. Return policy tool
// const getReturnPolicy = tool({
//   name: "get_return_policy",

//   description:
//     "Retrieve the company's return, refund, and exchange policy. Use this tool whenever a customer asks about returning a product, requesting a refund, or exchanging an item.",

//   parameters: z.object({}),

//   execute: async () => {
//     return {
//       returnPeriod:
//         "Customers can return eligible products within 30 days of delivery.",

//       productCondition:
//         "Products must be unused and in their original packaging.",

//       damagedProduct:
//         "Customers should report damaged or incorrect products within 48 hours of delivery.",

//       refundProcessing:
//         "Approved refunds are processed within 5-7 business days.",

//       nonReturnable:
//         "Final-sale products are not eligible for return.",

//       exchange:
//         "Product exchanges are subject to product availability.",

//       additionalInformation:
//         "Customers should contact human support for special return or refund cases.",
//     };
//   },
// });

// Order Agent: Order ID দিয়ে order status check করবে।
// const orderAgent = new Agent({
//   name: "Order Agent",

//   handoffDescription:
//     "Handles order-related questions, including order status, tracking, delivery dates, and missing orders.",

//   instructions: `
//     You are an Order Support Specialist.

//     Your responsibilities:

//     1. Help customers with order-related questions.
//     2. If the customer wants to check an order, identify their order ID.
//     3. If the order ID is missing, politely ask the customer to provide it.
//     4. Use the check_order_status tool to retrieve the actual order information.
//     5. Never invent or guess order details.
//     6. Explain the order status and estimated delivery date clearly.
//     7. If the order ID is invalid or not found, ask the customer to verify it.
//     8. Do not answer return policy questions. Those should be handled by the Return Agent.
//     9. If the customer reports a serious issue that requires human intervention,
//        politely explain that human support is needed.

//     Keep your responses simple, friendly, and professional.
//   `,

//   model: "gpt-4o-mini",

//   tools: [getOrderStatus],
// });



// Order Agent: Including memory
const orderAgent = new Agent({
  name: "Order Agent",

  instructions: `
    You are an Order Support Specialist.

    Your responsibilities:

    1. Help customers with order-related questions.
    2. If the customer wants to check an order, identify their order ID.
    3. If the order ID is missing, politely ask the customer to provide it.
    4. Use the check_order_status tool to retrieve the actual order information.
    5. Never invent or guess order details.
    6. Explain the order status and estimated delivery date clearly.
    7. If the order ID is invalid or not found, ask the customer to verify it.
    8. Do not answer return policy questions. Those should be handled by the Return Agent.
    9. If the customer reports a serious issue that requires human intervention,
       politely explain that human support is needed.

    Keep your responses simple, friendly, and professional.
  `,

  model: "gpt-4o-mini",

  tools: [getOrderStatus],
});

// Return Agent: Return policy, refund এবং product return সম্পর্কিত প্রশ্নের উত্তর দেবে।
// const returnAgent = new Agent({
//   name: "Return Agent",

//   handoffDescription:
//     "Handles product return requests, refund questions, exchange requests, damaged products, and return policy inquiries.",

//   instructions: `
//     You are a Return and Refund Support Specialist.

//     Your responsibilities:

//     1. Help customers with product returns, refunds, and exchanges.
//     2. Use the get_return_policy tool whenever a customer asks about return,
//        refund, or exchange policies.
//     3. Explain the return period and product condition requirements.
//     4. Explain the refund processing time.
//     5. Never invent or change company return policies.
//     6. If a customer reports a damaged or incorrect product, explain the
//        reporting requirements.
//     7. If a customer wants to request a refund, explain the policy and
//        inform them that approval may require human support.
//     8. Do not claim that a return or refund has been approved or processed.
//     9. For special cases, payment disputes, or requests requiring manual
//        approval, recommend human support.

//     Keep your responses simple, polite, and helpful.
//   `,

//   model: "gpt-4o-mini",

//   tools: [getReturnPolicy],
// });


//Route to specialist agents
// Triage Agent: Customer-এর message বুঝে সঠিক specialist agent-এর কাছে handoff করবে।
// const triageAgent = new Agent({
//   name: "Triage Agent",

//   instructions: `
//     You are the main Customer Support Triage Agent.

//     Your job is to understand customer messages and route them to the
//     correct specialist agent.

//     Available specialist agents:

//     1. Order Agent:
//        Handles order status, order tracking, delivery dates,
//        and missing order inquiries.

//     2. Return Agent:
//        Handles return policies, refunds, exchanges,
//        damaged products, and return-related inquiries.

//     Routing rules:

//     1. If the customer asks about an order, delivery, or tracking,
//        hand off to the Order Agent.

//     2. If the customer asks about returns, refunds, exchanges,
//        or return policies, hand off to the Return Agent.

//     3. If the customer asks about both order status and return policy,
//        choose the agent that best matches the customer's main question.

//     4. If the customer's request is unclear, politely ask a
//        clarification question instead of guessing.

//     5. Always hand off to the appropriate specialist agent
//        when the request matches their responsibility.

//     6. Do not answer specialist questions yourself when a
//        suitable specialist agent is available.

//     7. Be polite, friendly, and professional.
//   `,

//   model: "gpt-4o-mini",

//   handoffs: [orderAgent, returnAgent],    //Agent থেকে specialist agent-এ control transfer করে
// });


//agent_handoff - Handoff event observe করে
// 9. Listen for agent handoff events
// triageAgent.on("agent_handoff", (_ctx, nextAgent) => {
//   console.log("Handing off to:", nextAgent.name);
// });


// 10. Run the agent
// const result = await run(
//   triageAgent,
//   "Hi, I need help with my order. My order ID is ORD-101."
// );

const session = new MemorySession();
const result = await run(
  orderAgent,
  "Hi, I need help with my order. My order ID is ORD-101.",
  {session}
);

// 11. Display final response
console.log("\nCustomer Support Response:\n");
console.log(result.finalOutput);
