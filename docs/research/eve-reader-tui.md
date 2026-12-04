# Eve terminal reader handoff

[H5-32](https://linear.app/h5-codes/issue/H5-32/add-an-opt-in-eve-reader-command-for-eves-tui) adds the Even shell reader. The browser uses the existing workbench links for recorded sessions and trace details. Plain npm installs run no setup.

The Eve release used by this workbench, `1.0.0-rc.6`, has a fixed TUI command list. The [candidate Eve patch](eve-reader-upstream.patch) targets that release's source and adds the experimental `eve/experimental/trace-reader` capability. It is a proposal awaiting upstream review.

With a compatible Eve build, `npm exec -- even setup` asks once for the selected project. No is the default. An affirmative answer stores consent under the user's configuration directory keyed by the canonical project path. `npm exec -- even setup --disable` removes that consent. Restart the TUI to update its command menu.

The proposed TUI hook resolves the project's installed Even package, passes the current Eve session ID or a trace prefix, and keeps using Eve's existing session. It passes an agent ID when the target is a particular workspace member. Even makes the server start and reuse decision. A missing compatible Eve capability produces a setup message with the shell reader fallback.
