# Repository Instructions

These instructions apply across the repository. Read the matching [Frontend](fe/AGENTS.md) or [Backend](be/AGENTS.md) guide for code locations and setup commands. For cross-stack work, read both.

## Before changing code

- Check the working tree, then trace the current flow from its entry point through the implementation and callers. Check the relevant schemas and tests to understand the behavior that callers rely on.
- If requirements, inputs, expected behavior, or scope are unclear, ask a focused question and wait for the answer before editing the affected code.
- For a new feature or a change to a business or API flow, share the entry point, inputs, processing steps, expected outputs, and error cases. Include how the result will be checked. Wait for the requester's confirmation before implementing the flow.

## Implementation

- Reuse existing functions, components, types, and patterns when they already fit the required behavior.
- Make the smallest complete change that meets the request. Keep helpers, abstractions, dependencies, and cleanup tied to the approved scope.
- Preserve existing behavior and contracts outside the approved scope, including caller expectations, saved data, permissions, and error behavior. Preserve unrelated working-tree changes.
- For changes spanning frontend and backend, trace the actual request method, path, inputs, response fields, status codes, and authentication across both sides. Use the API schema and runtime response as the contract.

## Verification and handoff

- Use the commands in the relevant setup guide. Check the change through its normal entry point and cover the affected success and error cases. For end-to-end work, verify the client and API together.
- Review the final diff for unrelated changes and run `git diff --check`.
- Report the behavior changed, the checks run and their results, and any blocked or skipped check. Identify an issue as pre-existing only when there is evidence from the baseline.
