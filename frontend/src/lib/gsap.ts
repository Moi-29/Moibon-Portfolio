
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

// Registered once; imported dynamically by the components that need scroll choreography.
gsap.registerPlugin(ScrollTrigger);

export { gsap, ScrollTrigger };
