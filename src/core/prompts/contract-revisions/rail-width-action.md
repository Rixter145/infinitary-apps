# The first mate can set or reset a side rail's width

The captain asked to resize a rail by dragging it and keep that size, and approved the plan that builds it.
Each side rail's inner edge now drags, and the first mate sets what the drag sets.

The new `rail-width` app action's line, its one home, takes a rail and either `share`, its part of the window's width, or `reset`.
The `panel` action's line now says its `reset` also puts both rails back to their default width.
Both lines are read from the action catalog when asked, so the fixed context does not grow beyond the action's name.
