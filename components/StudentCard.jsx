import React from 'react';
import Image from 'next/image';
import styles from './StudentCard.module.css';

const StudentCard = ({ student }) => {
  return (
    <article className={styles.studentCard}>
      <div className={styles.media}>
        <Image
          src={student.photoUrl}
          alt={`${student.name} — ${student.exam || ''} ${student.year || ''} ${student.achievement || ''}`.trim()}
          width={320}
          height={320}
          unoptimized
          loading="lazy"
          decoding="async"
          className={styles.studentImage}
        />
      </div>

      <div className={styles.studentInfo}>
        <h3 className={styles.name}>{student.name}</h3>
        {student.achievement && <span className={styles.badge}>{student.achievement}</span>}
        {student.exam && <span className={styles.examTag}>{student.exam}</span>}
      </div>
    </article>
  );
};

export default StudentCard;
