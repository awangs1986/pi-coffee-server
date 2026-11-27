# Cross-user conversation commands

On a shared Host, use `/crossuser` in an existing conversation to see its
address. The address combines the stable Gitea account ID and the platform
conversation ID, separated by a slash.

The owner of destination B runs `/crossuser allow <A address> send,stop,context`
inside B. One source conversation may be authorized at a time. The default
permission is `send`. `/crossuser revoke` stops future requests. Existing inputs
admitted to the destination queue remain under the destination owner's controls.
Restoring, clearing context, or taking over B invalidates the previous grant.

From A:

- `/crossuser send <B address> <message>` places text into B's normal durable
  Agent queue. When B is idle, the queue can immediately start its next turn.
- `/crossuser start <B address> [message]` uses the send permission and requires
  an idle conversation. Omitting the message asks B to continue its current task.
- `/crossuser stop <B address>` requires stop permission and stops only the
  currently identified Host run. The destination's existing queue is preserved
  and its next item can start naturally.
- `/crossuser context <B address>` requires context permission and presents a
  bounded recent dialogue preview, with an explicit copy button. Tool output,
  attachment transfer, filesystem access, and entire transcript export are
  outside this command.

The Web verifies the logged-in numeric account ID and selects the administrator
configured shared Host route. Host verifies the originating and destination
conversation records and destination permission. A bare ID, forwarded input,
or a request made from a different conversation cannot grant access. Each message
contains Host-added source attribution. Acknowledgement means queue admission.
Identical request IDs are deduplicated within the retained receipt window. A
delivery interrupted between journal and queue writes reports uncertain and is
never automatically replayed. Receipts cap one destination at 12 attempts per
hour and 96 per day. Peer errors do not distinguish a missing conversation from
a missing grant. This command requires a direct user action in the Web composer.
The existing authorized Takeover skill remains an independent read-only workflow.
