# Markdown Syntax

A reference document that exercises the supported Markdown syntax.

## Emphasis

**Bold**, *italic*, and ~~strikethrough~~, plus `inline code`.

## Headings

### H3 heading

#### H4 heading

## Links and rules

[Downbeat](https://example.com) is a local-first editor.

---

## Lists

Unordered:

- first
- second
  - nested

Ordered:

1. one
2. two
3. three

Task list:

- [x] write the sample document
- [ ] open it in the editor

## Blockquote

> Quoted text
>
> continues on a second line.

## Table

| Feature | Supported |
| ------- | --------- |
| GFM     | yes       |
| Math    | yes       |

## Code blocks

```js
function greet(name) {
  return `hello ${name}`;
}
```

```python
def greet(name: str) -> str:
    return f"hello {name}"
```

```rust
fn main() {
    println!("hello");
}
```

```bash
echo "hello"
```

## Math

Inline: $e = mc^2$

Block:

$$
\int_{0}^{\infty} e^{-x^2} \, dx = \frac{\sqrt{\pi}}{2}
$$

## Footnote

This has a footnote.[^1]

[^1]: The footnote text.

## Image

![Sample](./sample.png)

## Phase 3

> [!NOTE]
> This is a callout. The marker above makes this blockquote a styled note.

See [[markdown-syntax]] for a wikilink to this file (it opens as a tab on click).

```mermaid
graph TD
  A[Start] --> B{Decision}
  B -->|yes| C[Done]
  B -->|no| A
```

![[markdown-syntax]]
