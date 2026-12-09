package sn.campusguide.campus.admin.brouillon;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/** Détails propres au Java ; le comportement du tracé est dans les cas communs (tests/graphe/cas.json). */
class AlleesTest {

    @Test
    void intersectionStricte() {
        assertThat(Allees.intersection(new int[]{0, 0}, new int[]{10, 10}, new int[]{0, 10}, new int[]{10, 0})).containsExactly(0.5, 5, 5);
        assertThat(Allees.intersection(new int[]{0, 0}, new int[]{10, 0}, new int[]{0, 5}, new int[]{10, 5})).isNull();   // parallèles
        assertThat(Allees.intersection(new int[]{0, 0}, new int[]{10, 0}, new int[]{10, 0}, new int[]{10, 10})).isNull(); // extrémité commune
    }
}
