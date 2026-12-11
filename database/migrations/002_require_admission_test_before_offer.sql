DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'admission_application_offer_requires_prerequisites'
          AND conrelid = 'school.admission_application'::regclass
    ) THEN
        ALTER TABLE school.admission_application
            ADD CONSTRAINT admission_application_offer_requires_prerequisites
            CHECK (
                status NOT IN ('offered', 'enrolled')
                OR (
                    test_marks IS NOT NULL
                    AND offered_grade IS NOT NULL
                    AND interview_result = 'cleared'
                )
            ) NOT VALID;
    END IF;
END;
$$;
