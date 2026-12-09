package sn.campusguide.campus.admin.fichiers;

import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;

class FichierServiceTest {

    private static byte[] octets(int... b) {
        var r = new byte[b.length];
        for (int i = 0; i < b.length; i++) r[i] = (byte) b[i];
        return r;
    }

    private static byte[] texte(String s) {
        return s.getBytes(StandardCharsets.UTF_8);
    }

    @Test
    void reconnaitLesImagesAuContenu() {
        assertThat(FichierService.extension(octets(0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 0))).isEqualTo("png");
        assertThat(FichierService.extension(octets(0xFF, 0xD8, 0xFF, 0xE0))).isEqualTo("jpg");
        assertThat(FichierService.extension(texte("RIFF\0\0\0\0WEBPVP8 "))).isEqualTo("webp");
        assertThat(FichierService.extension(texte("<svg xmlns=\"http://www.w3.org/2000/svg\"/>"))).isEqualTo("svg");
        assertThat(FichierService.extension(texte("﻿<?xml version=\"1.0\"?>\n<!-- plan\n du campus -->\n<!DOCTYPE svg>\n<svg>")))
                .isEqualTo("svg");
    }

    @Test
    void refuseCeQuiNEstPasUneImageAcceptee() {
        assertThat(FichierService.extension(texte("<html><script>alert(1)</script></html>"))).isNull();
        assertThat(FichierService.extension(texte("%PDF-1.7"))).isNull();
        assertThat(FichierService.extension(texte("GIF89a"))).isNull();
        assertThat(FichierService.extension(texte("x<svg>"))).isNull();
    }
}
