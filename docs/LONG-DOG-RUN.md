# Long Dog Run

A three-lane endless runner seen from behind Winston.

| Move | Touch | Keyboard |
| --- | --- | --- |
| Change lane | Swipe left or right | ← → or A D |
| Jump | Swipe up | ↑, W or Space |
| Duck, or drop fast in the air | Swipe down | ↓ or S |
| Pause | Pause button | Esc or P |

## Rules

- **Sausages** make him longer, up to 10. Each adds 0.2 to the points multiplier, but slows lane changes. He starts with 2, and they get rarer with every street.
- **Ducking** is a barrel roll that ripples from his head to his tail.
- **Crashing** costs 2 sausages on the first street and one more on each street after, up to 5. If he has fewer than that, the run ends. His length turns red when the next crash would end it.
- **Clipping the side of a van** bounces him back and costs 1 sausage. It never ends a run.
- **Streams** only soak him if his front and back are both over the water, so a long enough Winston walks across.
- **Vans** can be run along. Ramps lead up to the roofs.
- **Golden sausages** give five seconds of zoomies: faster, and nothing can stop him. At least 700 m apart.
- **The orange bandana** saves him from one crash. He wears it until it is used. At least 1,100 m apart.
- **Treats** are spent in the wardrobe.
- **Trails of treats** lead from one gap to the next.
- **A new street** starts every 650 m. It gives 100 points for each street finished so far, 10 treats, and 0.5 more on the multiplier for the rest of the run.
- The look goes round: autumn, spooky dusk, Christmas. Obstacles change to match.

## Getting harder

Each street adds something and keeps everything before it. The newest turns up most.

| Street | New |
| --- | --- |
| 2 | Vans driving the wrong way |
| 3 | Hurdles across every lane: jump then duck, or duck then jump. Threes from street 8 |
| 4 | Vans with one way through, which moves over a lane each time |
| 5 | Balls, pumpkins or snowballs rolling from kerb to kerb |
| 6 | Two lanes of oncoming vans |

Speed and tightness never stop rising. They build quickly at first, then ever more slowly. The numbers are in `sim.ts`.

- Players without a best score get a short lesson at the start.
