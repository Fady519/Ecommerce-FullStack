import { motion } from 'framer-motion';

const MotionDiv = motion.div;

/** Fades each page in. */
export default function PageTransition({ children }) {
  return (
    <MotionDiv
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.3 }}
    >
      {children}
    </MotionDiv>
  );
}
